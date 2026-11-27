'use strict';

const Homey = require('homey');

module.exports = class WFUSBDevice extends Homey.Device {

  /**
   * onInit is called when the device is initialized.
   */
  async onInit() {
    this.log('XY-WFUSB device has been initialized');
    this._mac = this.getData().macAddress;
    this.homey.app.watch(this._mac, this);
    this.registerCapabilityListener('onoff', async (value) => {
      this.homey.app.setSwitch(this._mac, value);
    });
  }

  /**
   * onAdded is called when the user adds the device, called just after pairing.
   */
  async onAdded() {
    this.log('XY-WFUSB device has been added');
  }

  /**
   * onSettings is called when the user updates the device's settings.
   * @param {object} event the onSettings event data
   * @param {object} event.oldSettings The old settings object
   * @param {object} event.newSettings The new settings object
   * @param {string[]} event.changedKeys An array of keys changed since the previous version
   * @returns {Promise<string|void>} return a custom message that will be displayed
   */
  async onSettings({ oldSettings, newSettings, changedKeys }) {
    this.log('XY-WFUSB device settings where changed');
  }

  /**
   * onRenamed is called when the user updates the device's name.
   * This method can be used this to synchronise the name to the device.
   * @param {string} name The new name
   */
  async onRenamed(name) {
    this.log('XY-WFUSB device was renamed');
  }

  /**
   * onDeleted is called when the user deleted the device.
   */
  async onDeleted() {
    this.log('XY-WFUSB device has been deleted');
    if (this._mac) this.homey.app.unwatch(this._mac);
  }

};
