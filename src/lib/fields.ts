/* Rules for registration details, shared by /register and /account. The backend must apply them too. */
export const rules = {
  name: (v: string) => v.trim().length >= 2,
  studentId: (v: string) => /^(\d{8}|\d{10})$/.test(v.trim()),
  department: (v: string) => v.trim().length >= 2,
  batch: (v: string) => v.trim().length >= 3,
  github: (v: string) => /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(cleanGithub(v)),
};
export const cleanGithub = (v: string) => v.trim().replace(/^https?:\/\/(www\.)?github\.com\//i, '').replace(/^@/, '').replace(/\/+$/, '');