import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/im/lark/client.js', () => ({
  sendEphemeralCard: vi.fn(async () => 'om_ephemeral'),
  sendUserMessage: vi.fn(async () => 'om_dm'),
}));

import { sendEphemeralCard, sendUserMessage } from '../src/im/lark/client.js';
import { deliverLoginReply } from '../src/core/login-reply.js';

const sessionReply = vi.fn(async () => 'om_session');
const input = () => ({
  location: 'group-ephemeral' as const,
  larkAppId: 'cli_test', chatId: 'oc_group', chatType: 'group' as const,
  threadId: undefined, sessionScope: 'chat' as const,
  replyTargetMode: 'plain' as const,
  senderOpenId: 'ou_sender', senderType: 'user',
  content: 'Authorize: https://example.test/code',
  privateFailureNotice: 'Private delivery failed',
  sessionReply,
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(sendEphemeralCard).mockResolvedValue('om_ephemeral');
  vi.mocked(sendUserMessage).mockResolvedValue('om_dm');
});

describe('/login reply placement', () => {
  it('keeps the existing session route by default', async () => {
    expect(await deliverLoginReply({ ...input(), location: undefined })).toBe('om_session');
    expect(sendEphemeralCard).not.toHaveBeenCalled();
    expect(sendUserMessage).not.toHaveBeenCalled();
  });

  it('sends only to the triggering user in a flat group', async () => {
    expect(await deliverLoginReply(input())).toBe('om_ephemeral');
    const [app, chat, user, card] = vi.mocked(sendEphemeralCard).mock.calls[0]!;
    expect([app, chat, user]).toEqual(['cli_test', 'oc_group', 'ou_sender']);
    expect(JSON.parse(card).elements[0].content).toContain('https://example.test/code');
    expect(sendUserMessage).not.toHaveBeenCalled();
    expect(sessionReply).not.toHaveBeenCalled();
  });

  it.each([
    { chatType: 'p2p' as const },
    { threadId: 'omt_thread' },
    { sessionScope: 'thread' as const },
    { replyTargetMode: 'quote' as const },
  ])('uses a private DM when the invocation cannot stay in the group', async patch => {
    expect(await deliverLoginReply({ ...input(), ...patch })).toBe('om_dm');
    expect(sendEphemeralCard).not.toHaveBeenCalled();
    expect(sendUserMessage).toHaveBeenCalledWith('cli_test', 'ou_sender', input().content);
    expect(sessionReply).not.toHaveBeenCalled();
  });

  it('falls back to DM after a rejected ephemeral send and never posts publicly', async () => {
    vi.mocked(sendEphemeralCard).mockRejectedValueOnce(new Error('18053'));
    expect(await deliverLoginReply(input())).toBe('om_dm');
    expect(sendUserMessage).toHaveBeenCalledOnce();
    expect(sessionReply).not.toHaveBeenCalled();
  });

  it.each([{ senderOpenId: '' }, { senderType: 'app' }])('does not deliver a login link to a non-human sender', async patch => {
    expect(await deliverLoginReply({ ...input(), ...patch })).toBe('om_session');
    expect(sendEphemeralCard).not.toHaveBeenCalled();
    expect(sendUserMessage).not.toHaveBeenCalled();
    expect(sessionReply).toHaveBeenCalledWith('Private delivery failed');
  });

  it('shows only a link-free recovery notice if both private routes fail', async () => {
    vi.mocked(sendEphemeralCard).mockRejectedValueOnce(new Error('18053'));
    vi.mocked(sendUserMessage).mockRejectedValueOnce(new Error('DM unavailable'));
    expect(await deliverLoginReply(input())).toBe('om_session');
    expect(sessionReply).toHaveBeenCalledWith('Private delivery failed');
    expect(sessionReply).not.toHaveBeenCalledWith(input().content);
  });
});
