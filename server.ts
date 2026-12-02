import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  CurrencyCode,
  FuelOffering,
  FuelType,
  QueueLevel,
  StationFuelReport,
  StockStatus,
} from './src/types/fuel.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, 'data');
const REPORTS_FILE = path.join(DATA_DIR, 'fuel-reports.json');

const VALID_STOCK: StockStatus[] = ['available', 'low', 'out', 'unknown'];
const VALID_QUEUES: QueueLevel[] = ['none', 'short', 'medium', 'long', 'closed'];
const VALID_CURRENCIES: CurrencyCode[] = ['MWK', 'KES', 'TZS', 'UGX', 'USD'];
const FUEL_TYPES: FuelType[] = ['petrol', 'diesel', 'paraffin', 'lpg'];

function ensureDataStore(): StationFuelReport[] {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(REPORTS_FILE)) {
    fs.writeFileSync(REPORTS_FILE, JSON.stringify([], null, 2), 'utf8');
    return [];
  }
  try {
    const raw = fs.readFileSync(REPORTS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StationFuelReport[]) : [];
  } catch {
    return [];
  }
}

let reports: StationFuelReport[] = ensureDataStore();

function persistReports(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(REPORTS_FILE, JSON.stringify(reports, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to persist fuel reports:', err);
  }
}

const sseClients = new Set<Response>();

function broadcastEvent(eventName: string, payload: unknown): void {
  const data = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(data);
    } catch {
      sseClients.delete(client);
    }
  }
}

function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[<>]/g, '').trim().slice(0, maxLength);
}

function sanitizeOffering(input: unknown): FuelOffering {
  const obj = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const status = VALID_STOCK.includes(obj.status as StockStatus)
    ? (obj.status as StockStatus)
    : 'unknown';
  const rawPrice = typeof obj.pricePerLitre === 'number' ? obj.pricePerLitre : Number(obj.pricePerLitre);
  const pricePerLitre =
    Number.isFinite(rawPrice) && rawPrice > 0 && rawPrice < 1000000
      ? Math.round(rawPrice * 100) / 100
      : undefined;
  return pricePerLitre !== undefined ? { status, pricePerLitre } : { status };
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, reportCount: reports.length });
  });

  app.get('/api/config', (_req: Request, res: Response) => {
    const googleMapsApiKey =
      process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';
    res.json({ googleMapsApiKey });
  });

  app.get('/api/reports', (req: Request, res: Response) => {
    const placeIdParam = typeof req.query.placeId === 'string' ? req.query.placeId.trim() : '';
    const sorted = [...reports].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const filtered = placeIdParam ? sorted.filter((r) => r.placeId === placeIdParam) : sorted;
    res.json({ reports: filtered.slice(0, 250) });
  });

  app.post('/api/reports', (req: Request, res: Response) => {
    const body = (typeof req.body === 'object' && req.body !== null ? req.body : {}) as Record<string, unknown>;
    const placeId = sanitizeText(body.placeId, 160);
    if (!placeId) {
      res.status(400).json({ error: 'A valid station identifier is required.' });
      return;
    }

    const rawFuels = (typeof body.fuels === 'object' && body.fuels !== null ? body.fuels : {}) as Record<string, unknown>;
    const fuels = {} as Record<FuelType, FuelOffering>;
    for (const fuel of FUEL_TYPES) {
      fuels[fuel] = sanitizeOffering(rawFuels[fuel]);
    }

    const queue = VALID_QUEUES.includes(body.queue as QueueLevel)
      ? (body.queue as QueueLevel)
      : 'none';
    const currency = VALID_CURRENCIES.includes(body.currency as CurrencyCode)
      ? (body.currency as CurrencyCode)
      : 'MWK';
    const note = sanitizeText(body.note, 240);
    const areaLabel = sanitizeText(body.areaLabel, 80);
    const reporterName = sanitizeText(body.reporterName, 40) || 'Motorist';

    const report: StationFuelReport = {
      id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      placeId,
      ...(areaLabel ? { areaLabel } : {}),
      fuels,
      queue,
      currency,
      note,
      reporterName,
      createdAt: new Date().toISOString(),
      confirmations: 1,
    };

    reports = [report, ...reports].slice(0, 500);
    persistReports();
    broadcastEvent('report_created', report);
    res.status(201).json({ report });
  });

  app.post('/api/reports/:reportId/confirm', (req: Request, res: Response) => {
    const reportId = sanitizeText(req.params.reportId, 80);
    const index = reports.findIndex((r) => r.id === reportId);
    if (index === -1) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    const updated: StationFuelReport = {
      ...reports[index],
      confirmations: reports[index].confirmations + 1,
    };
    reports[index] = updated;
    persistReports();
    broadcastEvent('report_confirmed', updated);
    res.json({ report: updated });
  });

  app.get('/api/events', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    res.write(`event: connected\ndata: ${JSON.stringify({ connected: true })}\n\n`);
    sseClients.add(res);

    const heartbeat = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mafuta Live server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
