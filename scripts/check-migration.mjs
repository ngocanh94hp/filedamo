import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
const root = path.resolve('src');
function walk(p){return readdirSync(p,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(p,e.name)):/\.(ts|tsx)$/.test(e.name)?[path.join(p,e.name)]:[])}
const patterns=[/from\s+['"]convex\/react['"]/,/['"]@\/convex\//, /['"]@usehercules\/auth['"]/,/['"]\.\/convex\.tsx['"]/, /['"]\.\/auth\.tsx['"]/];
const files=walk(root).filter(f=>patterns.some(r=>r.test(readFileSync(f,'utf8'))));
console.log(`Remaining Hercules/Convex-dependent source files: ${files.length}`);
for(const f of files)console.log(' - '+path.relative('.',f));
if(files.length){console.error('NOT READY FOR DEPLOYMENT: legacy dependencies remain.');process.exitCode=1}else{console.log('Static legacy-dependency check passed.');}
