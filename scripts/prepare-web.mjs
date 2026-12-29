import { mkdir, copyFile } from "node:fs/promises";
import sharp from "sharp";
await mkdir("www",{recursive:true});
await mkdir("resources",{recursive:true});
for (const file of ["index.html","manifest.json","sw.js","icon.svg"]) await copyFile(file,`www/${file}`);
await copyFile("icon.svg","resources/icon.svg");
await sharp("icon.svg").resize(1024,1024).png().toFile("resources/icon.png");
console.log("Boom web assets and Android icon prepared.");
