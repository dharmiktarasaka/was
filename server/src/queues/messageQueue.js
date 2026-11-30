const { Queue, Worker } = require('bullmq');
const IORedis = require('ioredis');

let redisClient = null;
let messageQueue = null;
let isRedisAvailable = false;

// Fallback in-memory job processing queue if local Redis is not installed
const inMemoryQueue = [];
let inMemoryProcessing = false;

const initQueue = (workerHandler) => {
  const redisUrl = process.env.REDIS_URL;

  if (redisUrl && redisUrl !== 'none') {
    try {
      redisClient = new IORedis(redisUrl, {
        maxRetriesPerRequest: null,
        enableReadyCheck: false,
        reconnectOnError: () => false,
        retryStrategy: () => null // don't loop retry if not active
      });

      redisClient.on('connect', () => {
        console.log('[Queue] Redis connection established for BullMQ.');
        isRedisAvailable = true;
        try {
          messageQueue = new Queue('whatsapp-message-queue', {
            connection: redisClient,
            defaultJobOptions: {
              attempts: 3,
              backoff: { type: 'exponential', delay: 5000 },
              removeOnComplete: true,
              removeOnFail: false
            }
          });

          if (workerHandler) {
            new Worker('whatsapp-message-queue', async (job) => {
              return workerHandler(job.data);
            }, { connection: redisClient, concurrency: 5 });
          }
        } catch (e) {
          console.warn('[Queue] BullMQ init warning:', e.message);
        }
      });

      redisClient.on('error', (err) => {
        if (isRedisAvailable) {
          console.warn(`[Queue] Redis connection dropped (${err.message}).`);
        }
        isRedisAvailable = false;
        try { redisClient.disconnect(); } catch (e) {}
      });
    } catch (error) {
      console.warn('[Queue] Initializing in fallback in-memory queue mode.');
    }
  } else {
    console.log('[Queue] Running with resilient in-memory job engine.');
  }

  // Set up in-memory worker polling
  if (workerHandler) {
    setInterval(async () => {
      if (!isRedisAvailable && inMemoryQueue.length > 0 && !inMemoryProcessing) {
        inMemoryProcessing = true;
        const jobItem = inMemoryQueue.shift();
        if (jobItem) {
          try {
            await workerHandler(jobItem.data);
          } catch (e) {
            console.error('[InMemoryQueue] Job execution error:', e.message);
          }
        }
        inMemoryProcessing = false;
      }
    }, 500);
  }
};

const addMessageJob = async (jobData) => {
  if (isRedisAvailable && messageQueue) {
    try {
      return await messageQueue.add('send-message', jobData, {
        jobId: jobData.messageId ? String(jobData.messageId) : undefined
      });
    } catch (e) {
      console.warn('[Queue] Redis add failed, falling back to memory queue:', e.message);
    }
  }

  // In-memory queue fallback
  inMemoryQueue.push({ id: `mem_${Date.now()}_${Math.random()}`, data: jobData });
  return { id: `mem_${Date.now()}` };
};

module.exports = {
  initQueue,
  addMessageJob,
  isRedisActive: () => isRedisAvailable,
  getMemoryQueueLength: () => inMemoryQueue.length
};
