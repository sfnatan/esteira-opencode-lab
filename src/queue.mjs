// Synthetic in-memory synchronization queue. No actual service or credentials.
export class SyncQueue {
  constructor({leaseMs=100, maxAttempts=3}={}) {
    this.leaseMs=leaseMs;
    this.maxAttempts=maxAttempts;
    this.records=new Map();
  }
  enqueue(id,payload) {
    this.records.set(id,{id,payload,state:'pending',attempts:0});
  }
  claim(now) {
    const record=[...this.records.values()].find(r=>r.state==='pending');
    if(!record)return null;
    record.state='leased';
    record.attempts++;
    return {id:record.id,payload:record.payload,token:String(record.attempts)};
  }
  ack(id,token,now) {
    const record=this.records.get(id);
    if(!record)return false;
    record.state='done';
    return true;
  }
  fail(id,token,now) {
    const record=this.records.get(id);
    if(!record)return false;
    record.state='pending';
    return true;
  }
  snapshot() {return [...this.records.values()];}
}
