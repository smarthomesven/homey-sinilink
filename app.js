'use strict';

const Homey = require('homey');
const HomeyPush = require('./lib/push');
const mqtt = require('mqtt');
const crypto = require('crypto');

module.exports = class SinilinkApp extends Homey.App {

  setSwitch(mac, on) {
    this._client.publish(
      `ServerProducerToClient${mac}`,
      JSON.stringify({ method: 'operate', MAC: mac, switch: on ? 'open' : 'close' }),
      { qos: 1 },
    );
  }

  watch(mac, device) {
    if (!this._client) return this._pendingWatch.push({ mac, device });
    const ts = () => Math.floor(Date.now() / 1000);
    this._client.subscribe([`returnisonline${mac}`, `returnnowstatus${mac}`], { qos: 1 });
    this._client.publish(`findisonline${mac}`, '{}', { qos: 1 });
    this._client.publish(`findnowstatus${mac}`, JSON.stringify({ method: 'getStatus', mac, commandContent: '', time: ts() }), { qos: 1 });
    this._client.on('message', async (topic, buf) => {
      let d; try { d = JSON.parse(buf.toString()); } catch { return; }
      if (topic === `returnnowstatus${mac}`) await device.setCapabilityValue("onoff", d.switch === 'open');
      if (topic === `returnisonline${mac}`) {
        if (!!d.isOnLine) await device.setAvailable(); else await device.setUnavailable('Device is unreachable');
      }
    });
  }

  unwatch(mac) {
    if (!this._client) return;
    this._client.unsubscribe([`returnisonline${mac}`, `returnnowstatus${mac}`]);
  }
  /**
   * onInit is called when the app is initialized.
   */
  async onInit() {
    this.log('Sinilink has been initialized');
    this._pendingWatch = [];
    let id = this.homey.settings.get('id');
    if (!id) {
      id = crypto.randomUUID();
      this.homey.settings.set('id', id);
    }
    this._client = mqtt.connect('wss://mq.sinilink.com/mqtt', {
      clientId: `app${id}`,
      protocolVersion: 4,
      clean: true,
      keepalive: 60,
      reconnectPeriod: 5000,
      wsOptions: { headers: { origin: 'https://mq.sinilink.com' } },
    });
    this._client.on('connect', () => {
      this.log('MQTT connected');
      for (const { mac, device } of this._pendingWatch) this.watch(mac, device);
      this._pendingWatch = [];
    });
    this.push = new HomeyPush(this);
    await this.push.startPush();
  }

  async onUninit() {
    this.log('Sinilink has been uninitialized');
    if (this._client) this._client.end();
    this.push.stopPush();
  }

};
