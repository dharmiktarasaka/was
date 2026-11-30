let ioInstance = null;

const initSocket = (io) => {
  ioInstance = io;
  io.on('connection', (socket) => {
    // Join tenant room based on authenticated user id
    socket.on('join', (userId) => {
      if (userId) {
        socket.join(String(userId));
      }
    });
  });
};

const getIO = () => ioInstance;

module.exports = {
  initSocket,
  getIO
};
