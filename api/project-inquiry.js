import { chooseInquiryHandler } from '../server/project-inquiry.js';
const handler=chooseInquiryHandler();
export const GET=handler;
export const POST=handler;
