import { NextResponse } from 'next/server';
import * as xlsx from 'xlsx';
import { Redis } from '@upstash/redis';

// Initialize Upstash Redis client from environment variables
const redis = Redis.fromEnv();

async function getDatabase() {
  // We use a hash in Redis to store all metrics
  let data = await redis.hgetall('dashboard_metrics');
  
  if (!data || Object.keys(data).length === 0) {
    const initialData = {
      totalReach: 0,
      totalImpressions: 0,
      totalInteractions: 0,
      totalFoundersReached: 0,
      totalVCsReached: 0,
      uploadsCount: 0
    };
    await redis.hset('dashboard_metrics', initialData);
    return initialData;
  }
  return data;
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
    
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    
    const rawData = xlsx.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];
    
    let impressions = 0;
    let reach = 0;
    let interactions = 0;
    
    let foundersPercent = 0;
    let vcsPercent = 0;

    for (const row of rawData) {
      if (!row || row.length === 0) continue;
      const key = String(row[0]).trim();
      
      if (key === 'Impressions') impressions = Number(row[1]) || 0;
      if (key === 'Members reached' || key === 'Reach') reach = Number(row[1]) || 0;
      if (key === 'Social engagements' || key === 'Interactions') interactions = Number(row[1]) || 0;
      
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

    // Initialize if empty
    await getDatabase();

    // Increment metrics atomically in Redis to prevent race conditions from concurrent uploads
    await Promise.all([
      redis.hincrby('dashboard_metrics', 'totalReach', reach),
      redis.hincrby('dashboard_metrics', 'totalImpressions', impressions),
      redis.hincrby('dashboard_metrics', 'totalInteractions', interactions),
      redis.hincrby('dashboard_metrics', 'totalFoundersReached', foundersReached),
      redis.hincrby('dashboard_metrics', 'totalVCsReached', vcsReached),
      redis.hincrby('dashboard_metrics', 'uploadsCount', 1)
    ]);

    // Return the updated data
    const updatedData = await getDatabase();
    return NextResponse.json(updatedData);
    
  } catch (error: any) {
    console.error("Upload error:", error);
    return NextResponse.json({ error: error.message || 'Error processing file' }, { status: 500 });
  }
}

export async function GET() {
  try {
    const data = await getDatabase();
    return NextResponse.json(data);
  } catch (error: any) {
    console.error("GET error:", error);
    // If KV is not configured yet (e.g., local dev without env vars), return zeroes to prevent crash
    return NextResponse.json({
      totalReach: 0,
      totalImpressions: 0,
      totalInteractions: 0,
      totalFoundersReached: 0,
      totalVCsReached: 0,
      uploadsCount: 0
    });
  }
}
