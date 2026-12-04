# `/login` 回复位置

每个 Bot 可在 `bots.json` 中配置：

```json
{
  "loginReplyLocation": "group-ephemeral"
}
```

也可由 Bot 管理员在飞书中执行 `/botconfig set loginReplyLocation group-ephemeral`，立即生效。此模式适用于普通群中的 `/login`、`/login bytedcli`、`/login lark`、`/login --scope`、`/login status` 及完成确认：回复以仅发起人可见的临时卡片发在群里，不要求 Bot 开启全局可见。

飞书的临时卡片接口不支持话题定位。命令来自话题、话题群或单聊时，以及普通群发送失败时，Bot 私信发起人。两种私密投递都失败时，只在原会话提示如何恢复，不公开授权链接。机器人发起的 `/login` 会被拒绝。

默认不配置时继续使用当前会话的原回复路径。执行 `/botconfig unset loginReplyLocation` 可恢复默认。
