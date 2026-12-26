import { WebhookConfig, SheetModel, SheetRecord } from '../types';

export interface WebhookPayload {
  event: 'RECORD_CREATED' | 'RECORD_UPDATED' | 'TEST_PING';
  timestamp: string;
  source: string;
  sheet: {
    id: string;
    slug: string;
    name: string;
  };
  record: SheetRecord;
  metadata: {
    platform: string;
    version: string;
  };
}

export interface WebhookTestResult {
  success: boolean;
  statusCode: number;
  message: string;
  payload: WebhookPayload;
}

/**
 * Dispatches active webhooks matching the sheet and event.
 */
export async function dispatchWebhooks(
  webhooks: WebhookConfig[],
  event: 'RECORD_CREATED' | 'RECORD_UPDATED',
  sheet: SheetModel,
  record: SheetRecord
): Promise<Array<{ webhookId: string; success: boolean; error?: string }>> {
  // Filter active webhooks for this event and sheet
  const matchingWebhooks = webhooks.filter((wh) => {
    if (!wh.isActive || !wh.targetUrl) return false;
    
    // Check sheet matching
    if (wh.sheetId && wh.sheetId !== 'ALL' && wh.sheetId !== sheet.id) {
      return false;
    }

    // Check event matching
    if (wh.event === 'ALL_CHANGES') return true;
    if (wh.event === event) return true;
    
    return false;
  });

  if (matchingWebhooks.length === 0) return [];

  const payload: WebhookPayload = {
    event,
    timestamp: new Date().toISOString(),
    source: 'Magic No-Code Platform (Kurdish ERP)',
    sheet: {
      id: sheet.id,
      slug: sheet.slug,
      name: sheet.nameKuSorani,
    },
    record,
    metadata: {
      platform: 'Magic No-Code',
      version: '1.0.0',
    },
  };

  const results = await Promise.all(
    matchingWebhooks.map(async (wh) => {
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'X-Magic-Event': event,
          'X-Magic-Sheet': sheet.slug,
        };

        if (wh.secretToken) {
          headers['Authorization'] = `Bearer ${wh.secretToken}`;
          headers['X-Magic-Secret'] = wh.secretToken;
        }

        // Fire and catch potential CORS / network errors
        await fetch(wh.targetUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
          mode: 'no-cors', // To allow cross-origin webhook endpoints like n8n/Zapier/Make from browser
        });

        wh.lastTriggeredAt = new Date().toISOString().replace('T', ' ').slice(0, 16);
        wh.lastStatus = 'SUCCESS';

        return { webhookId: wh.id, success: true };
      } catch (err: any) {
        wh.lastTriggeredAt = new Date().toISOString().replace('T', ' ').slice(0, 16);
        wh.lastStatus = 'FAILED';
        return { webhookId: wh.id, success: false, error: err?.message || 'Network error' };
      }
    })
  );

  return results;
}

/**
 * Tests an individual webhook configuration and returns detailed payload & status.
 */
export async function testWebhookEndpoint(
  webhook: WebhookConfig,
  sheet?: SheetModel
): Promise<WebhookTestResult> {
  const sampleSheet = sheet || {
    id: 'sheet_invoices',
    slug: 'invoices',
    nameKuSorani: 'پسوولەکانی فرۆشتن',
    records: [],
    fields: [],
  };

  const sampleRecord: SheetRecord = {
    id: `rec_test_${Date.now()}`,
    inv_number: 'INV-TEST-2026',
    customer_name: 'کۆمپانیای نموونەیی هەولێر',
    total_usd: 1250,
    total_iqd: 1912500,
    status: 'پەسەندکراو (Approved)',
  };

  const payload: WebhookPayload = {
    event: 'TEST_PING',
    timestamp: new Date().toISOString(),
    source: 'Magic No-Code Platform (Kurdish ERP)',
    sheet: {
      id: sampleSheet.id,
      slug: sampleSheet.slug,
      name: sampleSheet.nameKuSorani,
    },
    record: sampleRecord,
    metadata: {
      platform: webhook.platform,
      version: '1.0.0',
    },
  };

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Magic-Event': 'TEST_PING',
    };

    if (webhook.secretToken) {
      headers['Authorization'] = `Bearer ${webhook.secretToken}`;
    }

    // Try fetch
    await fetch(webhook.targetUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      mode: 'no-cors',
    });

    return {
      success: true,
      statusCode: 200,
      message: 'پەیوەندی تاقیکاری بە سەرکەوتوویی نێردرا بۆ ناونیشانی وێبهووک',
      payload,
    };
  } catch (error: any) {
    // If browser block occurs, still provide payload inspection
    return {
      success: false,
      statusCode: 0,
      message: error?.message || 'هەڵە لە پەیوەندی کردن بە وێبهووک',
      payload,
    };
  }
}
