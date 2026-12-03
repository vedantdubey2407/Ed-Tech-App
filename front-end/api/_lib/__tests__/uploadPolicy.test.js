import { describe, it, expect } from 'vitest';
import { uploadPolicy, UploadDenied, UPLOAD_LIMITS } from '../uploadPolicy.js';
import { verifyIdToken } from '../firebaseAuth.js';
import { LIMITS } from '../../../src/api/config.js';

const instructor = { uid: 'inst1', role: 'instructor' };
const student = { uid: 'stu1', role: 'student' };

describe('upload policy', () => {
  it('lets instructors upload videos into their own folder only', () => {
    const ok = uploadPolicy('courses/inst1/videos/1700000000000_intro.mp4', instructor);
    expect(ok.maximumSizeInBytes).toBe(UPLOAD_LIMITS.videoBytes);
    expect(ok.allowedContentTypes).toContain('video/mp4');
    expect(ok.addRandomSuffix).toBe(true);
    expect(() => uploadPolicy('courses/someoneelse/videos/a.mp4', instructor)).toThrow(UploadDenied);
  });

  it('does not let students upload lecture videos', () => {
    expect(() => uploadPolicy('courses/stu1/videos/a.mp4', student)).toThrow(/Only instructors/);
  });

  it('lets learners submit into their own folder only', () => {
    const ok = uploadPolicy('submissions/as-math-1/stu1/1700000000000_work.pdf', student);
    expect(ok.maximumSizeInBytes).toBe(UPLOAD_LIMITS.submissionBytes);
    expect(ok.allowedContentTypes).toContain('application/pdf');
    expect(() => uploadPolicy('submissions/as-math-1/other/work.pdf', student)).toThrow(UploadDenied);
  });

  it('rejects anonymous users, traversal and unknown locations', () => {
    expect(() => uploadPolicy('submissions/a/stu1/x.pdf', null)).toThrow(expect.objectContaining({ status: 401 }));
    expect(() => uploadPolicy('submissions/../stu1/x.pdf', student)).toThrow(expect.objectContaining({ status: 400 }));
    expect(() => uploadPolicy('/submissions/a/stu1/x.pdf', student)).toThrow(UploadDenied);
    expect(() => uploadPolicy('public/anything.html', student)).toThrow(/not allowed/);
    expect(() => uploadPolicy('submissions/a/stu1/bad name<>.pdf', student)).toThrow(UploadDenied);
  });

  it('keeps client and server size limits in sync', () => {
    expect(LIMITS.videoBytes).toBe(UPLOAD_LIMITS.videoBytes);
    expect(LIMITS.submissionBytes).toBe(UPLOAD_LIMITS.submissionBytes);
  });

  it('rejects missing or malformed Firebase tokens without a network call', async () => {
    await expect(verifyIdToken(null)).rejects.toMatchObject({ status: 401 });
    await expect(verifyIdToken('not-a-jwt')).rejects.toMatchObject({ status: 401 });
  });
});
