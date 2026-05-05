const EventEmitter = require('events');

class DisbursementEventEmitter extends EventEmitter {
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
        console.error('Error sending to disbursement client:', error);
        this.removeClient(client);
      }
    });
  }

  // เรียกใช้เมื่อมีการเปลี่ยนแปลงข้อมูล disbursement
  notifyDisbursementChange(changeType, data = {}) {
    this.emit('disbursement-changed', { changeType, data });
    this.broadcastUpdate('disbursement-updated', { changeType, ...data });
  }
}

const disbursementEmitter = new DisbursementEventEmitter();

module.exports = disbursementEmitter;
