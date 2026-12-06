// Runs by itself after every website form (contact, dealer, warranty) that Netlify accepts (spam is skipped).
// Keeps a copy of the enquiry so the owner can see it in the website editor (Enquiries) with a New/Called/Done status.
import { connectLambda, getStore } from '@netlify/blobs';
import { leadFromPayload, saveLog } from '../lib/admin-core.mjs';
import { blobStore } from '../lib/store.mjs';

export const handler = async (event) => {
  try {
    connectLambda(event);
    const { payload } = JSON.parse(event.body || '{}');
    if (!payload) return { statusCode: 200, body: 'no payload' };
    const lead = leadFromPayload(payload);
    await blobStore(getStore, 'eventual').set(lead.key, lead);
    return { statusCode: 200, body: 'ok' };
  } catch (e) {
    console.error('[submission-created]', e && e.message);
    try { await saveLog(blobStore(getStore, 'eventual'), { kind: 'server', msg: 'Form copy not saved to Enquiries: ' + ((e && e.message) || e), page: 'form function' }); } catch { /* ignore */ }
    return { statusCode: 200, body: 'not saved' }; // never block the form
  }
};
