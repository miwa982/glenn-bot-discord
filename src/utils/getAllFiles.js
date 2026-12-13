import fs from 'fs';
import path from 'path';

export default function getAllFiles(directory, foldersOnly = false) {
  const fileNames = [];
  if (!fs.existsSync(directory)) return fileNames;

  const files = fs.readdirSync(directory, { withFileTypes: true });
  for (const file of files) {
    const filePath = path.join(directory, file.name);

    if (foldersOnly) {
      if (file.isDirectory()) fileNames.push(filePath);
    } else if (file.isFile() && file.name.endsWith('.js')) {
      fileNames.push(filePath);
    }
  }

  return fileNames;
}
