const mongoose = require('mongoose');
const { getCollection } = require('./nedbAdapter');

function isMongoConnected() {
  return mongoose.connection.readyState === 1;
}

class QueryChain {
  constructor(executor) {
    this._executor = executor;
    this._sort = null;
    this._skip = 0;
    this._limit = 0;
    this._populates = [];
    this._select = null;
  }

  sort(s) { this._sort = s; return this; }
  skip(s) { this._skip = Number(s) || 0; return this; }
  limit(l) { this._limit = Number(l) || 0; return this; }
  populate(field, select) { this._populates.push({ field, select }); return this; }
  select(sel) { this._select = sel; return this; }

  async exec() {
    let results = await this._executor();
    if (!Array.isArray(results)) {
      return results;
    }
    // Apply sort in memory
    if (this._sort) {
      const keys = Object.keys(this._sort);
      results.sort((a, b) => {
        for (const k of keys) {
          const dir = this._sort[k] < 0 ? -1 : 1;
          const valA = a[k] instanceof Date ? a[k].getTime() : a[k];
          const valB = b[k] instanceof Date ? b[k].getTime() : b[k];
          if (valA < valB) return -1 * dir;
          if (valA > valB) return 1 * dir;
        }
        return 0;
      });
    }
    // Apply skip & limit
    if (this._skip > 0) results = results.slice(this._skip);
    if (this._limit > 0) results = results.slice(0, this._limit);
    return results;
  }

  then(onFulfilled, onRejected) {
    return this.exec().then(onFulfilled, onRejected);
  }

  catch(onRejected) {
    return this.exec().catch(onRejected);
  }
}

function createModelProxy(modelName, mongooseModel) {
  const nedb = getCollection(modelName);

  return {
    find(query = {}) {
      if (isMongoConnected()) return mongooseModel.find(query);
      return new QueryChain(async () => {
        const cleanQ = sanitizeQuery(query);
        const docs = await nedb.find(cleanQ);
        return docs.map(d => wrapDoc(d, nedb));
      });
    },

    findOne(query = {}) {
      if (isMongoConnected()) return mongooseModel.findOne(query);
      return new QueryChain(async () => {
        const cleanQ = sanitizeQuery(query);
        const doc = await nedb.findOne(cleanQ);
        return doc ? wrapDoc(doc, nedb) : null;
      });
    },

    findById(id) {
      if (isMongoConnected()) return mongooseModel.findById(id);
      return new QueryChain(async () => {
        const doc = await nedb.findOne({ _id: String(id) });
        return doc ? wrapDoc(doc, nedb) : null;
      });
    },

    async findByIdAndUpdate(id, update, options = {}) {
      if (isMongoConnected()) return mongooseModel.findByIdAndUpdate(id, update, options);
      return this.findOneAndUpdate({ _id: String(id) }, update, options);
    },

    async findOneAndUpdate(query, update, options = {}) {
      if (isMongoConnected()) return mongooseModel.findOneAndUpdate(query, update, options);
      const cleanQ = sanitizeQuery(query);
      let existing = await nedb.findOne(cleanQ);
      if (!existing && options.upsert) {
        existing = await nedb.insert({ 
          ...cleanQ, 
          _id: cleanQ._id || `id_${Date.now()}_${Math.random().toString(36).substring(7)}`, 
          createdAt: new Date() 
        });
      }
      if (!existing) return null;

      const updated = applyUpdate(existing, update);
      await nedb.update({ _id: existing._id }, updated);
      return wrapDoc(updated, nedb);
    },

    async findByIdAndDelete(id) {
      if (isMongoConnected()) return mongooseModel.findByIdAndDelete(id);
      return this.findOneAndDelete({ _id: String(id) });
    },

    async findOneAndDelete(query) {
      if (isMongoConnected()) return mongooseModel.findOneAndDelete(query);
      const cleanQ = sanitizeQuery(query);
      const doc = await nedb.findOne(cleanQ);
      if (doc) await nedb.remove({ _id: doc._id }, {});
      return doc;
    },

    async deleteOne(query) {
      return this.findOneAndDelete(query);
    },

    async deleteMany(query) {
      if (isMongoConnected()) return mongooseModel.deleteMany(query);
      const cleanQ = sanitizeQuery(query);
      return nedb.remove(cleanQ, { multi: true });
    },

    async updateOne(query, update, options = {}) {
      if (isMongoConnected()) return mongooseModel.updateOne(query, update, options);
      const cleanQ = sanitizeQuery(query);
      return nedb.update(cleanQ, update, options);
    },

    async updateMany(query, update, options = {}) {
      if (isMongoConnected()) return mongooseModel.updateMany(query, update, options);
      const cleanQ = sanitizeQuery(query);
      return nedb.update(cleanQ, update, { ...options, multi: true });
    },

    async create(docData) {
      if (isMongoConnected()) return mongooseModel.create(docData);
      const id = docData._id ? String(docData._id) : `id_${Date.now()}_${Math.random().toString(36).substring(7)}`;
      const newDoc = {
        ...docData,
        _id: id,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      const inserted = await nedb.insert(newDoc);
      return wrapDoc(inserted, nedb);
    },

    async insertMany(docs = []) {
      if (isMongoConnected()) return mongooseModel.insertMany(docs);
      const inserted = [];
      for (const d of docs) {
        const id = d._id ? String(d._id) : `id_${Date.now()}_${Math.random().toString(36).substring(7)}`;
        const newDoc = {
          ...d,
          _id: id,
          createdAt: new Date(),
          updatedAt: new Date()
        };
        const ins = await nedb.insert(newDoc);
        inserted.push(wrapDoc(ins, nedb));
      }
      return inserted;
    },

    async countDocuments(query = {}) {
      if (isMongoConnected()) return mongooseModel.countDocuments(query);
      const cleanQ = sanitizeQuery(query);
      return nedb.count(cleanQ);
    },

    async aggregate(pipeline) {
      if (isMongoConnected()) return mongooseModel.aggregate(pipeline);
      return [];
    }
  };
}

function sanitizeQuery(query) {
  if (!query || typeof query !== 'object') return {};
  const result = {};
  for (const [k, v] of Object.entries(query)) {
    if (k === 'userId' || k === 'campaignId' || k === 'contactId' || k === '_id') {
      if (typeof v === 'string') {
        result[k] = v;
      } else if (v && typeof v === 'object' && v._bsontype === 'ObjectID') {
        result[k] = String(v);
      } else {
        result[k] = v;
      }
    } else {
      result[k] = v;
    }
  }
  return result;
}

function applyUpdate(doc, update) {
  const res = { ...doc, updatedAt: new Date() };
  if (update.$set) Object.assign(res, update.$set);
  if (update.$inc) {
    for (const [k, v] of Object.entries(update.$inc)) res[k] = (res[k] || 0) + v;
  }
  if (update.$addToSet) {
    for (const [k, v] of Object.entries(update.$addToSet)) {
      if (!Array.isArray(res[k])) res[k] = [];
      res[k].push(v);
    }
  }
  for (const [k, v] of Object.entries(update)) {
    if (!k.startsWith('$')) res[k] = v;
  }
  return res;
}

function wrapDoc(doc, nedb) {
  if (!doc) return null;
  const wrapped = { ...doc };
  wrapped.save = async function() {
    this.updatedAt = new Date();
    await nedb.update({ _id: this._id }, this);
    return this;
  };
  wrapped.select = function() { return wrapped; };
  wrapped.populate = function() { return wrapped; };
  return wrapped;
}

module.exports = { createModelProxy };
