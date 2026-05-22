import apiClient, { unwrap } from './client';

export const ocrApi = {
  /** Returns { visionAvailable, provider } — call once per session. */
  capabilities: () => unwrap(apiClient.get('/ocr/capabilities')),

  /**
   * Send image to backend Vision-LLM (Claude). Returns structured bill fields.
   * Throws if vision is not configured server-side — caller should then fall
   * back to local Tesseract preprocessing.
   */
  extract: (file) => {
    const form = new FormData();
    form.append('file', file);
    return unwrap(
      apiClient.post('/ocr/extract', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 90_000,
      }),
    );
  },
};
