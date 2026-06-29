import { NextResponse } from 'next/server';
import * as xlsx from 'xlsx';
import fs from 'fs';
import path from 'path';

const DATA_FILE = path.join(process.cwd(), 'data.json');

// Initialize data file if it doesn't exist
if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, JSON.stringify({
    totalReach: 0,
    totalImpressions: 0,
    totalInteractions: 0,
    totalFoundersReached: 0,
    totalVCsReached: 0,
    uploadsCount: 0
  }, null, 2));
}

function getDatabase() {
  const data = fs.readFileSync(DATA_FILE, 'utf-8');
  return JSON.parse(data);
}

function saveDatabase(data: any) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    
    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const workbook = xlsx.read(buffer, { type: 'buffer' });
    
    // Usually the first sheet contains the post analytics
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    
    // Parse to JSON (array of arrays to handle unstructured rows)
    const rawData = xlsx.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];
    
    let impressions = 0;
    let reach = 0;
    let interactions = 0;
    
    let foundersPercent = 0;
    let vcsPercent = 0;

    // Parse the unstructured format
    for (const row of rawData) {
      if (!row || row.length === 0) continue;
      const key = String(row[0]).trim();
      
      if (key === 'Impressions') impressions = Number(row[1]) || 0;
      if (key === 'Members reached' || key === 'Reach') reach = Number(row[1]) || 0;
      if (key === 'Social engagements' || key === 'Interactions') interactions = Number(row[1]) || 0;
      
      // Demographics parsing
      if (key === 'Job title') {
        const title = String(row[1]).trim().toLowerCase();
        const percentStr = String(row[2]).replace('%', '').replace('<', '').trim();
        const percent = Number(percentStr) / 100 || 0;
        
        if (title.includes('founder') || title.includes('chief executive officer') || title === 'ceo') {
          foundersPercent += percent;
        }
      }
      
      if (key === 'Industry') {
        const industry = String(row[1]).trim().toLowerCase();
        const percentStr = String(row[2]).replace('%', '').replace('<', '').trim();
        const percent = Number(percentStr) / 100 || 0;
        
        if (industry.includes('venture capital') || industry.includes('private equity')) {
          vcsPercent += percent;
        }
      }
    }
    
    const foundersReached = Math.round(reach * foundersPercent);
    const vcsReached = Math.round(reach * vcsPercent);

    // Update database
    const db = getDatabase();
    db.totalReach += reach;
    db.totalImpressions += impressions;
    db.totalInteractions += interactions;
    db.totalFoundersReached += foundersReached;
    db.totalVCsReached += vcsReached;
    db.uploadsCount += 1;
    
    saveDatabase(db);

    return NextResponse.json(db);
    
  } catch (error: any) {
    console.error("Upload error:", error);
    return NextResponse.json({ error: error.message || 'Error processing file' }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json(getDatabase());
}
