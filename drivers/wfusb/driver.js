'use strict';

const Homey = require('homey');
const axios = require('axios');
const crypto = require('crypto');
const codes = require('country-codes-list');

const KEY = Buffer.from('0123456789abcd0123456789', 'utf8');


module.exports = class WFUSBDriver extends Homey.Driver {

  /**
   * onInit is called when the driver is initialized.
   */
  async onInit() {
    this.log('XY-WFUSB driver has been initialized');
  }

  async api(path, token) {
    const res = await axios.post(`https://app.sinilink.com${path}`, null, { headers: { xauthtoken: token } });
    const json = await res.data;
    if (!json.success) throw new Error((json.errorMsg || []).join(', ') || `API error on ${path}`);
    return json.result;
  }

  encrypt(s) {
    const c = crypto.createCipheriv('des-ede3-ecb', KEY, null);
    return Buffer.concat([c.update(s, 'utf8'), c.final()]).toString('base64');
  }

  async onPair(session) {
    session.setHandler('login', async (data) => {
      try {
        if (this.homey.settings.get('token')) return await session.showView('list_devices');
        const email = data.email;
        const password = data.password;
        if (!email || !password) return false;
        const form = new FormData();
        const ipinfo = await axios.get('https://ipinfo.io/json');
        const ipCountry = ipinfo.data.country;
        const countryCode = `+${codes.findOneByCode(ipCountry).countryCallingCode || "86"}`;
        form.append('params', this.encrypt(`{dianHuaQuHao:"${countryCode}",phone:"${email}",password:"${password}",locale:"en_US"}`));
        const res = await axios.post('https://app.sinilink.com/api/user/login?lang=en_US', form, { headers: {} });
        this.log(res.data);
        const token = res.data.result.appLoginToken;
        if (!token) return false;
        this.homey.settings.set('token', token);
        await session.showView('list_devices');
      } catch (err) {
        this.error('Login failed', err);
        return false;
      }
    });

    session.setHandler('list_devices', async () => {
      return await this.onPairListDevices();
    });
  }

  /**
   * onPairListDevices is called when a user is adding a device
   * and the 'list_devices' view is called.
   * This should return an array with the data of devices that are available for pairing.
   */
  async onPairListDevices() {
    const token = this.homey.settings.get('token');
    const classes = await this.api('/api/userDevice/getAllUserDeviceClassify', token);
    const devices = [];
    for (const c of classes) {
      const list = await this.api(`/api/userDevice/getDevicesByClassifyId?classifyId=${c.businessId}`, token);
      devices.push(...list); // macAddress, nickName, guJianBanBen, share
    }
    const wfUsbDevices = devices.filter(d => d.guJianDownLoadUrl.startsWith('http://www.sinilink.com/download/gujian/WFUSB'));
    return wfUsbDevices.map(d => ({
      name: d.nickName,
      data: {
        macAddress: d.macAddress,
      },
    }));
  }

};
