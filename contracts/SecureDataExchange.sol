// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract SecureDataExchange {
    struct MetadataDokumen {
        string storagePointer;
        string encryptedAesKey;
        address owner;
        address recipient;
        uint256 expirationTime;
    }

    mapping(uint256 => MetadataDokumen) private _documents;
    uint256 private _documentIdCounter;

    function registerDocument(
        string memory _pointer, 
        string memory _encryptedKey, 
        address _recipient, 
        uint256 _ttlSeconds
    ) public returns (uint256) {
        _documentIdCounter++;
        uint256 newDocId = _documentIdCounter;

        _documents[newDocId] = MetadataDokumen({
            storagePointer: _pointer,
            encryptedAesKey: _encryptedKey,
            owner: msg.sender,
            recipient: _recipient,
            expirationTime: block.timestamp + _ttlSeconds
        });

        return newDocId;
    }

    function getDocumentData(uint256 _docId) public view returns (string memory, string memory) {
        MetadataDokumen memory doc = _documents[_docId];
        require(msg.sender == doc.recipient, "Bukan penerima sah (Akses Ditolak)!");
        require(block.timestamp <= doc.expirationTime, "Akses hangus! Waktu tunggu (TTL) telah kedaluwarsa.");
        return (doc.storagePointer, doc.encryptedAesKey);
    }
}
