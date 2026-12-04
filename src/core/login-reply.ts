import { sendEphemeralCard, sendUserMessage } from '../im/lark/client.js';
import { logger } from '../utils/logger.js';

export type LoginReplyLocation = 'session' | 'group-ephemeral';

/** Keep login links private when the configured group-only route is unavailable. */
export async function deliverLoginReply(input: {
  location: LoginReplyLocation | undefined;
  larkAppId: string;
  chatId: string | undefined;
  chatType: 'group' | 'p2p' | undefined;
  threadId: string | undefined;
  sessionScope: 'chat' | 'thread' | undefined;
  replyTargetMode: 'plain' | 'thread' | 'quote' | undefined;
  senderOpenId: string;
  senderType: string;
  content: string;
  privateFailureNotice: string;
  sessionReply: (content: string) => Promise<string>;
}): Promise<string> {
  if (input.location !== 'group-ephemeral') return input.sessionReply(input.content);
  if (input.senderType !== 'user' || !input.senderOpenId.startsWith('ou_')) {
    return input.sessionReply(input.privateFailureNotice);
  }
  // The ephemeral API has only a chat_id. A thread-scope invocation inside a
  // plain group would put the card at the group top level, outside its topic.
  if (input.chatId && input.chatType === 'group' && !input.threadId
    && input.sessionScope !== 'thread'
    && input.replyTargetMode !== 'thread' && input.replyTargetMode !== 'quote') {
    const card = JSON.stringify({
      config: { wide_screen_mode: true },
      elements: [{ tag: 'markdown', content: input.content }],
    });
    try {
      return await sendEphemeralCard(input.larkAppId, input.chatId, input.senderOpenId, card);
    } catch {
      // Topic groups reject ephemeral cards. A private DM is the safe fallback.
      logger.warn('[login-reply] group ephemeral unavailable; trying private DM');
    }
  }
  try {
    return await sendUserMessage(input.larkAppId, input.senderOpenId, input.content);
  } catch {
    logger.warn('[login-reply] private DM unavailable; sending public recovery notice without login link');
    return input.sessionReply(input.privateFailureNotice);
  }
}
