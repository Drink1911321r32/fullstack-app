const EventEmitter = require('events');

class BorrowingEventEmitter extends EventEmitter {
  constructor() {
    super();
    this.clients = new Set();
  }

  addClient(res) {
    this.clients.add(res);
  }

  removeClient(res) {
    this.clients.delete(res);
  }

  broadcastUpdate(eventType, data) {
    this.clients.forEach(client => {
      try {
        client.write(`data: ${JSON.stringify({ type: eventType, data, timestamp: new Date() })}\n\n`);
      } catch (error) {
        console.error('Error sending to borrowing client:', error);
        this.removeClient(client);
      }
    });
  }

  // เรียกใช้เมื่อมีการเปลี่ยนแปลงข้อมูล borrowing
  notifyBorrowingChange(changeType, data = {}) {
    this.emit('borrowing-changed', { changeType, data });
    this.broadcastUpdate('borrowing-updated', { changeType, ...data });
  }
}

const borrowingEmitter = new BorrowingEventEmitter();

module.exports = borrowingEmitter;
