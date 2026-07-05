FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

# Kita akan mengekspos port kustom 9988
EXPOSE 9988

CMD ["npx", "hardhat", "node", "--port", "9988"]
