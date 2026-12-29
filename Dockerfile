FROM node:20

WORKDIR /src

COPY package.json package-lock.json ./

RUN npm install

COPY . .

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
