// Vercel Function: issues short-lived Vercel Blob upload tokens.
// The file itself goes straight from the browser to Blob; this function only
// checks who is uploading and where (see _lib/uploadPolicy.js).
import { handleUpload } from '@vercel/blob/client';
import { uploadPolicy, UploadDenied } from './_lib/uploadPolicy.js';
import { verifyIdToken, fetchRole } from './_lib/firebaseAuth.js';

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        let idToken = null;
        try {
          idToken = JSON.parse(clientPayload ?? '{}').idToken ?? null;
        } catch {
          /* handled below */
        }
        const user = await verifyIdToken(idToken);
        const needsRole = pathname.startsWith('courses/');
        const role = needsRole ? await fetchRole(user.uid, idToken) : 'student';
        const options = uploadPolicy(pathname, { ...user, role });
        return { ...options, tokenPayload: JSON.stringify({ uid: user.uid }) };
      },
    });
    return Response.json(result);
  } catch (err) {
    const status = err instanceof UploadDenied ? err.status : 400;
    if (!(err instanceof UploadDenied)) console.error('blob-upload failed:', err);
    return Response.json({ error: err.message || 'Upload could not be authorised.' }, { status });
  }
}
