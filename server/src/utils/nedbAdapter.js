const Datastore = require('nedb-promises');
const path = require('path');
const fs = require('fs');

const dataDir = path.join(__dirname, '../../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const collections = {};

function getCollection(name) {
  if (!collections[name]) {
    const filename = path.join(dataDir, `${name}.db`);
    collections[name] = Datastore.create({
      filename,
      autoload: true
    });
  }
  return collections[name];
}

module.exports = { getCollection };
