# Home Lights

Runs a home's lights from the browser: its zones, patterns and scenes, on RVL strips and Philips Hue bulbs and outlets. It runs on a Raspberry Pi with Ethernet on the home network, where the phone and the Hue bridge are, and Wi-Fi on the RVL fleet's network.

## The fleet's network

The [coordinator](https://github.com/rvl-system/rvl-firmware/tree/main/coordinator), an ESP32, makes the Wi-Fi network that the boards and the Pi join. It and every board are built in rvl-firmware with the network's name and passphrase in two environment variables:

```bash
DEFAULT_WIFI_SSID='<name>' DEFAULT_WIFI_PASSPHRASE='<passphrase>' ./project.ts -b -f coordinator
DEFAULT_WIFI_SSID='<name>' DEFAULT_WIFI_PASSPHRASE='<passphrase>' ./project.ts -b -f mini
```

- The name is at most 31 characters, the longest a board stores.
- The passphrase is 8 to 63 characters, with no `"`, `\`, `'` or `$`, because the build passes it through a compiler flag that changes or breaks on them.
- An empty passphrase makes an open network, and one under 8 characters makes none.
- A board stores the name and passphrase on its first boot, and keeps them through later flashes.

## Setting up the Pi

### The card

In Raspberry Pi Imager, pick Raspberry Pi OS Lite (64-bit). NodeSource's Node 26 packages are for 64-bit ARM only. In Imager's customization, set:

- the hostname, which names the page: `homelights` gives `http://homelights.local/`;
- the user `pi`, which the unit runs as;
- the Wi-Fi: the fleet's network name and passphrase, and the country;
- SSH.

### Wi-Fi

Imager saves the Wi-Fi as a NetworkManager profile named `netplan-wlan0-<name>`. The Pi's Broadcom chip can't join the coordinator's network as it comes. Every try fails, and `journalctl -t wpa_supplicant` shows `CTRL-EVENT-ASSOC-REJECT bssid=00:00:00:00:00:00 status_code=16`. Two options for its driver fix that. They turn off the chip's WPA3 support, its own handling of the passphrase handshake, which wpa_supplicant then does, and its own roaming:

```bash
echo "options brcmfmac roamoff=1 feature_disable=0x82000" | sudo tee /etc/modprobe.d/brcmfmac.conf
sudo reboot
```

After the reboot, `sudo cat /sys/module/brcmfmac/parameters/roamoff` prints `1`, and `nmcli connection show --active` lists the profile on `wlan0`.

- The Pi tries the network only while it shows in a scan. With the coordinator off, the logs show no try at all.
- To change the passphrase, edit the profile. raspi-config's Wi-Fi option fails on a network that already has one, with "802-11-wireless-security.key-mgmt: property is missing".

  ```bash
  sudo nmcli connection modify netplan-wlan0-<name> wifi-sec.psk '<passphrase>'
  sudo nmcli connection up netplan-wlan0-<name>
  ```

### Node and the checkout

Node 26 or later comes from NodeSource, whose package puts `node` where systemd finds it. Under nvm it isn't, and the unit's `ExecStart` then needs nvm's full path to `node`.

```bash
curl -fsSL https://deb.nodesource.com/setup_26.x | sudo bash
sudo apt install -y nodejs git
git clone https://github.com/rvl-system/rvl-js.git ~/rvl-js
cd ~/rvl-js
npm ci
npm run build
```

### The Hue bridge

The app reads the bridge from `~/.homelights/hue-bridge.json` when it starts, and never writes it. Without the file, Philips Hue is off, and Settings and the log say so. Copy the file from 1Password:

```bash
mkdir -p ~/.homelights
nano ~/.homelights/hue-bridge.json
chmod 600 ~/.homelights/hue-bridge.json
```

```json
{
  "address": "<the bridge's IP address>",
  "bridgeId": "<the bridge's ID>",
  "applicationKey": "<the key>"
}
```

A key belongs to the bridge, so one works on every machine. To make a new one, find the bridge's address and ID at <https://discovery.meethue.com> from a browser on the home network, press the bridge's link button, then run:

```bash
curl -k -X POST https://<address>/api -d '{"devicetype":"home-lights#pi"}'
```

The `username` in the answer is the key. curl needs `-k` because Signify signs the bridge's certificate, which curl doesn't know. The app checks it.

### The service

The unit in this folder, [home-lights.service](home-lights.service), runs the app as `pi` from `/home/pi/rvl-js`, on port 80, with RVL on `wlan0`. It starts the app again whenever it ends, which is how "Reboot server" in Settings works. It's linked by its path, so a pull updates it:

```bash
sudo systemctl enable --now /home/pi/rvl-js/apps/home-lights/home-lights.service
```

- The page is at `http://<hostname>.local/` on the home network. On the phone, add it to the home screen.
- `journalctl -u home-lights -f` follows the app's log.
- The app keeps its zones, patterns and scenes in `~/.homelights/db.sqlite`, outside the checkout, so an update never touches them.

### Updating

```bash
cd ~/rvl-js
git pull
npm ci
npm run build
sudo systemctl daemon-reload
sudo systemctl restart home-lights
```

`daemon-reload` matters only when the unit changed. A restart sends every light its state again.

## Running it elsewhere

From the repo's root, after `npm run build`, `npm start -w home-lights -- --interface <interface>` runs it on port 4981.

- `--interface` names the interface on the fleet's network. Without it, RVL is off.
- `--port` picks another port.
- `npm run dev -w home-lights` runs it with Vite serving the page, which then updates on an edit.

## License

GPL-3.0, see [LICENSE](../../LICENSE).
