const fs = require("fs"),
  obj = fs.readFileSync("model/record.obj");
for (let i = 0; i < obj.readUInt16LE(2); i++) {
  const s = 20 + i * 40;
  if (obj.toString("ascii", s, s + 7) === ".record") {
    const start = obj.readUInt32LE(s + 20);
    const data = obj.subarray(start, start + 190 * 8);
    if (data.readFloatLE(0) < 3 || data.readFloatLE(0) > 4)
      throw Error("Perfil inválido");
    fs.writeFileSync("public/assets/record.bin", data);
    process.exit(0);
  }
}
throw Error("Seção ausente");
