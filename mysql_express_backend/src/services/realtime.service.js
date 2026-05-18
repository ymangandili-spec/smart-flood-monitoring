let io = null;

function setIo(socketServer) {
  io = socketServer;
}

function emit(eventName, payload) {
  if (!io) return;
  io.emit(eventName, payload);
}

module.exports = {
  setIo,
  emitReading(reading) {
    emit("new_reading", reading);
  },
  emitDevice(device) {
    emit("device_updated", device);
  },
  emitAlert(alert) {
    emit("alert_created", alert);
  },
  emitDeviceStatus(payload) {
    emit("device_status_changed", payload);
  },
};
