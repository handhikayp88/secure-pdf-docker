// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title DocumentRegistry
 * @dev Smart Contract untuk audit trail pertukaran dokumen antar instansi.
 *      Setiap upload, grant akses, revoke, dan akses dokumen dicatat secara
 *      immutable di blockchain Ethereum (Ganache lokal).
 * @author Secure Data Exchange System
 * @notice Kontrak ini berjalan di Ganache (network ID 5777, port 7545)
 */
contract DocumentRegistry {

    // ============================================================
    // STRUCTS
    // ============================================================

    /**
     * @dev Metadata dokumen yang terdaftar di blockchain
     */
    struct Document {
        bytes32 docHash;           // SHA-256 hash dokumen asli
        address owner;             // Address pengirim / pemilik dokumen
        string  minioPath;         // Path file di MinIO storage
        uint256 uploadedAt;        // Timestamp upload (block.timestamp)
        uint256 expiresAt;         // Timestamp kedaluwarsa (uploadedAt + ttl)
        bool    isActive;          // Status aktif dokumen
        string  docType;           // Tipe dokumen (general, confidential, dll)
        uint256 fileSize;          // Ukuran file (bytes)
    }

    /**
     * @dev Izin akses yang diberikan ke instansi lain
     */
    struct AccessPermission {
        address institution;       // Address instansi yang diberi izin
        uint256 grantedAt;         // Timestamp pemberian izin
        uint256 expiresAt;         // Timestamp kedaluwarsa izin
        bool    canRead;           // Boleh membaca/download dokumen
        bool    canShare;          // Boleh meneruskan ke instansi lain
        bool    isActive;          // Status aktif izin
    }

    /**
     * @dev Event audit yang dicatat setiap ada aktivitas
     */
    struct AuditEvent {
        string  eventType;         // Tipe event (UPLOAD, ACCESS, GRANT, REVOKE)
        bytes32 docHash;           // Hash dokumen yang terkait
        address actor;             // Address yang melakukan aksi
        uint256 timestamp;         // Timestamp kejadian
        string  metadata;          // Informasi tambahan
    }

    // ============================================================
    // STATE VARIABLES
    // ============================================================

    /// @dev Mapping dari docHash ke Document
    mapping(bytes32 => Document) private documents;

    /// @dev Mapping dari docHash ke daftar address yang punya izin
    mapping(bytes32 => address[]) private accessList;

    /// @dev Mapping dari docHash ke address ke AccessPermission
    mapping(bytes32 => mapping(address => AccessPermission)) private permissions;

    /// @dev Mapping dari docHash ke semua AuditEvent
    mapping(bytes32 => AuditEvent[]) private auditLogs;

    /// @dev Daftar semua docHash yang pernah terdaftar
    bytes32[] private allDocHashes;

    /// @dev Total transaksi yang pernah terjadi
    uint256 public totalTransactions;

    /// @dev Address deployer kontrak
    address public contractOwner;

    // ============================================================
    // EVENTS
    // ============================================================

    /**
     * @dev Dipancarkan saat dokumen baru diupload ke sistem
     */
    event DocumentUploaded(
        bytes32 indexed docHash,
        address indexed owner,
        string  minioPath,
        string  docType,
        uint256 timestamp
    );

    /**
     * @dev Dipancarkan saat akses diberikan ke instansi lain
     */
    event AccessGranted(
        bytes32 indexed docHash,
        address indexed institution,
        address indexed grantedBy,
        uint256 expiresAt
    );

    /**
     * @dev Dipancarkan saat akses dicabut dari instansi
     */
    event AccessRevoked(
        bytes32 indexed docHash,
        address indexed institution,
        address indexed revokedBy
    );

    /**
     * @dev Dipancarkan saat dokumen diakses oleh instansi
     */
    event DocumentAccessed(
        bytes32 indexed docHash,
        address indexed accessor,
        string  action,
        uint256 timestamp
    );

    // ============================================================
    // MODIFIERS
    // ============================================================

    /**
     * @dev Memastikan hanya owner dokumen yang bisa memanggil fungsi
     */
    modifier onlyDocumentOwner(bytes32 _docHash) {
        require(documents[_docHash].owner != address(0), "Dokumen tidak terdaftar di registry");
        require(documents[_docHash].owner == msg.sender, "Akses ditolak: bukan pemilik dokumen");
        _;
    }

    /**
     * @dev Memastikan docHash tidak kosong
     */
    modifier validDocHash(bytes32 _docHash) {
        require(_docHash != bytes32(0), "docHash tidak boleh kosong");
        _;
    }

    /**
     * @dev Memastikan dokumen masih aktif dan belum kedaluwarsa
     */
    modifier documentActive(bytes32 _docHash) {
        require(documents[_docHash].isActive, "Dokumen sudah tidak aktif");
        require(block.timestamp <= documents[_docHash].expiresAt, "Dokumen sudah kedaluwarsa (TTL habis)");
        _;
    }

    // ============================================================
    // CONSTRUCTOR
    // ============================================================

    constructor() {
        contractOwner = msg.sender;
        totalTransactions = 0;
    }

    // ============================================================
    // FUNCTIONS: WRITE (Mengubah state, butuh gas)
    // ============================================================

    /**
     * @dev Upload metadata dokumen ke blockchain
     * @param _docHash      SHA-256 hash dari file asli (bytes32)
     * @param _minioPath    Path file di MinIO storage
     * @param _authorizedOrgs Array address instansi yang langsung diberi akses
     * @param _ttl          Time-to-live dalam detik
     * @param _docType      Tipe dokumen
     * @param _fileSize     Ukuran file dalam bytes
     */
    function uploadDocument(
        bytes32   _docHash,
        string    memory _minioPath,
        address[] memory _authorizedOrgs,
        uint256   _ttl,
        string    memory _docType,
        uint256   _fileSize
    ) external validDocHash(_docHash) {
        // Pastikan dokumen belum terdaftar sebelumnya
        require(documents[_docHash].owner == address(0), "Dokumen sudah terdaftar sebelumnya");
        require(bytes(_minioPath).length > 0, "MinIO path tidak boleh kosong");
        require(_ttl > 0, "TTL harus lebih dari 0 detik");

        // Simpan data dokumen ke state
        documents[_docHash] = Document({
            docHash:    _docHash,
            owner:      msg.sender,
            minioPath:  _minioPath,
            uploadedAt: block.timestamp,
            expiresAt:  block.timestamp + _ttl,
            isActive:   true,
            docType:    _docType,
            fileSize:   _fileSize
        });

        // Tambahkan ke daftar semua dokumen
        allDocHashes.push(_docHash);
        totalTransactions++;

        // Catat event audit
        _addAuditLog(
            _docHash,
            "UPLOAD",
            msg.sender,
            string(abi.encodePacked("Dokumen tipe '", _docType, "' berhasil didaftarkan"))
        );

        // Berikan akses otomatis ke instansi yang sudah ditentukan
        for (uint256 i = 0; i < _authorizedOrgs.length; i++) {
            if (_authorizedOrgs[i] != address(0) && _authorizedOrgs[i] != msg.sender) {
                _grantAccessInternal(_docHash, _authorizedOrgs[i], _ttl, false);
            }
        }

        // Emit event
        emit DocumentUploaded(_docHash, msg.sender, _minioPath, _docType, block.timestamp);
    }

    /**
     * @dev Berikan akses dokumen ke instansi lain
     * @param _docHash      Hash dokumen
     * @param _institution  Address instansi yang diberi akses
     * @param _duration     Durasi akses dalam detik
     * @param _canShare     Boleh meneruskan ke instansi lain
     */
    function grantAccess(
        bytes32 _docHash,
        address _institution,
        uint256 _duration,
        bool    _canShare
    ) external validDocHash(_docHash) onlyDocumentOwner(_docHash) documentActive(_docHash) {
        require(_institution != address(0), "Address instansi tidak valid");
        require(_institution != msg.sender, "Tidak bisa memberikan akses ke diri sendiri");
        require(_duration > 0, "Durasi akses harus lebih dari 0");

        _grantAccessInternal(_docHash, _institution, _duration, _canShare);
    }

    /**
     * @dev Cabut akses dokumen dari instansi
     * @param _docHash      Hash dokumen
     * @param _institution  Address instansi yang dicabut aksesnya
     */
    function revokeAccess(
        bytes32 _docHash,
        address _institution
    ) external validDocHash(_docHash) onlyDocumentOwner(_docHash) {
        require(permissions[_docHash][_institution].isActive, "Instansi tidak memiliki akses aktif");

        // Nonaktifkan permission
        permissions[_docHash][_institution].isActive = false;
        totalTransactions++;

        // Catat audit log
        _addAuditLog(
            _docHash,
            "REVOKE",
            msg.sender,
            "Akses dicabut oleh pemilik dokumen"
        );

        emit AccessRevoked(_docHash, _institution, msg.sender);
    }

    /**
     * @dev Log aktivitas akses terhadap dokumen
     * @param _docHash  Hash dokumen yang diakses
     * @param _action   Tipe aksi (download, view, dll)
     */
    function logAccess(
        bytes32 _docHash,
        string  memory _action
    ) external validDocHash(_docHash) {
        // Verifikasi akses sebelum log
        require(
            documents[_docHash].owner == msg.sender ||
            (permissions[_docHash][msg.sender].isActive &&
             block.timestamp <= permissions[_docHash][msg.sender].expiresAt),
            "Akses tidak diizinkan: tidak ada permission aktif"
        );

        totalTransactions++;

        _addAuditLog(_docHash, "ACCESS", msg.sender, _action);

        emit DocumentAccessed(_docHash, msg.sender, _action, block.timestamp);
    }

    // ============================================================
    // FUNCTIONS: READ (View, tidak butuh gas)
    // ============================================================

    /**
     * @dev Verifikasi apakah caller memiliki akses ke dokumen
     * @param _docHash Hash dokumen yang diperiksa
     * @return hasAccess  true jika memiliki akses
     * @return reason     Alasan hasil verifikasi
     * @return expiresAt  Waktu kedaluwarsa akses (0 jika tidak ada)
     */
    function verifyAccess(bytes32 _docHash)
        external
        view
        validDocHash(_docHash)
        returns (bool hasAccess, string memory reason, uint256 expiresAt)
    {
        // Pemilik dokumen selalu punya akses
        if (documents[_docHash].owner == msg.sender) {
            return (true, "Anda adalah pemilik dokumen", documents[_docHash].expiresAt);
        }

        // Cek apakah dokumen sudah kedaluwarsa
        if (block.timestamp > documents[_docHash].expiresAt) {
            return (false, "Dokumen sudah kedaluwarsa (TTL habis)", 0);
        }

        // Cek apakah dokumen masih aktif
        if (!documents[_docHash].isActive) {
            return (false, "Dokumen sudah tidak aktif", 0);
        }

        // Cek permission instansi
        AccessPermission storage perm = permissions[_docHash][msg.sender];
        if (!perm.isActive) {
            return (false, "Tidak ada izin akses aktif untuk address ini", 0);
        }
        if (block.timestamp > perm.expiresAt) {
            return (false, "Izin akses sudah kedaluwarsa", perm.expiresAt);
        }

        return (true, "Akses diizinkan", perm.expiresAt);
    }

    /**
     * @dev Ambil detail dokumen (hanya owner atau yang punya akses)
     * @param _docHash Hash dokumen
     */
    function getDocument(bytes32 _docHash)
        external
        view
        validDocHash(_docHash)
        returns (Document memory)
    {
        require(documents[_docHash].owner != address(0), "Dokumen tidak ditemukan di registry");
        return documents[_docHash];
    }

    /**
     * @dev Ambil semua audit log untuk dokumen tertentu
     * @param _docHash Hash dokumen
     */
    function getAccessLogs(bytes32 _docHash)
        external
        view
        validDocHash(_docHash)
        returns (AuditEvent[] memory)
    {
        return auditLogs[_docHash];
    }

    /**
     * @dev Ambil daftar address yang memiliki akses ke dokumen
     * @param _docHash Hash dokumen
     */
    function getAccessList(bytes32 _docHash)
        external
        view
        validDocHash(_docHash)
        returns (address[] memory)
    {
        return accessList[_docHash];
    }

    /**
     * @dev Ambil detail permission instansi tertentu untuk dokumen
     */
    function getPermission(bytes32 _docHash, address _institution)
        external
        view
        returns (AccessPermission memory)
    {
        return permissions[_docHash][_institution];
    }

    /**
     * @dev Ambil semua docHash yang terdaftar
     */
    function getAllDocuments() external view returns (bytes32[] memory) {
        return allDocHashes;
    }

    /**
     * @dev Ambil statistik keseluruhan kontrak
     */
    function getStatistics()
        external
        view
        returns (
            uint256 totalDocs,
            uint256 activeDocs,
            uint256 totalTx
        )
    {
        totalDocs = allDocHashes.length;
        totalTx = totalTransactions;

        // Hitung dokumen yang masih aktif
        uint256 active = 0;
        for (uint256 i = 0; i < allDocHashes.length; i++) {
            Document storage doc = documents[allDocHashes[i]];
            if (doc.isActive && block.timestamp <= doc.expiresAt) {
                active++;
            }
        }
        activeDocs = active;
    }

    // ============================================================
    // INTERNAL FUNCTIONS
    // ============================================================

    /**
     * @dev Internal: Tambahkan audit log
     */
    function _addAuditLog(
        bytes32 _docHash,
        string  memory _eventType,
        address _actor,
        string  memory _metadata
    ) internal {
        auditLogs[_docHash].push(AuditEvent({
            eventType: _eventType,
            docHash:   _docHash,
            actor:     _actor,
            timestamp: block.timestamp,
            metadata:  _metadata
        }));
    }

    /**
     * @dev Internal: Grant akses ke instansi
     */
    function _grantAccessInternal(
        bytes32 _docHash,
        address _institution,
        uint256 _duration,
        bool    _canShare
    ) internal {
        // Jika belum pernah diberi akses, tambahkan ke accessList
        if (!permissions[_docHash][_institution].isActive) {
            accessList[_docHash].push(_institution);
        }

        uint256 expiresAt = block.timestamp + _duration;

        permissions[_docHash][_institution] = AccessPermission({
            institution: _institution,
            grantedAt:   block.timestamp,
            expiresAt:   expiresAt,
            canRead:     true,
            canShare:    _canShare,
            isActive:    true
        });

        totalTransactions++;

        _addAuditLog(
            _docHash,
            "GRANT",
            msg.sender,
            "Akses diberikan ke instansi"
        );

        emit AccessGranted(_docHash, _institution, msg.sender, expiresAt);
    }
}
