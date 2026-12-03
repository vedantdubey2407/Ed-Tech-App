// Who may upload what, and where. Pure: no network, no secrets, unit-tested.
// Files in api/ whose name starts with "_" are not deployed as functions.

export const UPLOAD_LIMITS = {
  videoBytes: 200 * 1024 * 1024, // the Vercel Hobby Blob allowance is 1 GB in total
  submissionBytes: 25 * 1024 * 1024,
};

const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime'];
const SUBMISSION_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/zip',
  'application/x-zip-compressed',
  'application/x-ipynb+json',
  'application/json',
  'text/plain',
  'text/csv',
  'text/markdown',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/octet-stream', // .ipynb and other files the browser cannot type
];

const SEGMENT = /^[A-Za-z0-9_-]{1,128}$/;
const FILE = /^[\w.-]{1,160}$/;

export class UploadDenied extends Error {
  constructor(message, status = 403) {
    super(message);
    this.status = status;
  }
}

/**
 * Decide whether `user` ({ uid, role }) may upload to `pathname`.
 * Returns the options for Vercel Blob's client token, or throws UploadDenied.
 *
 *   courses/{uid}/videos/{file}                 instructors, own folder only
 *   submissions/{assignmentId}/{uid}/{file}     any signed-in user, own folder only
 */
export function uploadPolicy(pathname, user) {
  if (!user?.uid) throw new UploadDenied('Sign in to upload files.', 401);
  if (typeof pathname !== 'string' || pathname.includes('..') || pathname.startsWith('/')) {
    throw new UploadDenied('Invalid upload path.', 400);
  }
  const parts = pathname.split('/');

  if (parts[0] === 'courses' && parts.length === 4 && parts[2] === 'videos') {
    const [, owner, , file] = parts;
    if (owner !== user.uid || !FILE.test(file)) throw new UploadDenied('You can only upload into your own folder.');
    if (user.role !== 'instructor') throw new UploadDenied('Only instructors can upload lecture videos.');
    return { allowedContentTypes: VIDEO_TYPES, maximumSizeInBytes: UPLOAD_LIMITS.videoBytes, addRandomSuffix: true };
  }

  if (parts[0] === 'submissions' && parts.length === 4) {
    const [, assignmentId, owner, file] = parts;
    if (!SEGMENT.test(assignmentId) || owner !== user.uid || !FILE.test(file)) {
      throw new UploadDenied('You can only upload into your own folder.');
    }
    return { allowedContentTypes: SUBMISSION_TYPES, maximumSizeInBytes: UPLOAD_LIMITS.submissionBytes, addRandomSuffix: true };
  }

  throw new UploadDenied('Uploads are not allowed to this location.');
}
