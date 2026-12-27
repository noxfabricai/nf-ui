const banner = String.raw`
 _   _ _____     _   _ ___
| \ | |  ___|   | | | |_ _|
|  \| | |_ _____| | | || |
| |\  |  _|_____| |_| || |
|_| \_|_|        \___/|___|

NoxFabric UI · https://noxfabric.com/?ref=npm
`.trimStart();

module.exports = banner;

if (require.main === module && process.stdout.isTTY && !process.env.CI) {
  process.stdout.write(banner);
}
