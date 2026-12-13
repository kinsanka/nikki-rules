# Nikki 游戏规则

`Game-Steam-Full.yaml` 保留 blackmatrix7 游戏全集并合入下载补丁。`Steam-Download.yaml` 只用于 Steam 下载，避免把商店、社区、其他游戏一起直连。两者都使用 `behavior: classical` 和 `format: yaml`，不是完整的代理配置。

按需合并到现有配置，保留其他过滤项和兜底规则。若已有 game7，替换对应提供者即可，不要重复定义。以下过滤列表适用于 blacklist 模式。

`game7` 含共享 CDN 的域名后缀，会让同后缀的其他业务也使用真实 DNS 解析，不建议整包用于 DIRECT。`SteamDownload` 只扩展下载专用子域。共享的 `wanwang.space` 和 `tliveapp.com` 仅匹配已知子树，不匹配整个平台。

```yaml
rule-providers:
  game7:
    type: http
    behavior: classical
    format: yaml
    url: https://raw.githubusercontent.com/kinsanka/nikki-rules/main/Game-Steam-Full.yaml
    path: ./ruleset/game7.yaml
    interval: 86400
  SteamDownload:
    type: http
    behavior: classical
    format: yaml
    url: https://raw.githubusercontent.com/kinsanka/nikki-rules/main/Steam-Download.yaml
    path: ./ruleset/SteamDownload.yaml
    interval: 86400
dns:
  fake-ip-filter:
    - rule-set:game7
    - rule-set:SteamDownload
rules:
  - RULE-SET,SteamDownload,DIRECT
```

GitHub Actions 每天北京时间 05:37 计划运行，支持手动触发。首次发布应同时上传生成文件。需要启用 Actions 并允许工作流写入 main。只有内容变化才提交，拉取或校验失败时不发布。公共仓库长期无活动时 GitHub 可能停用定时任务，请在 Actions 中检查。Nikki 按自己的周期拉取，不会立即刷新。

本地运行：Node.js 20+ 和 curl，执行 `node sync.mjs`。`steam-extra.txt` 是固定补充规则，每行一条。自动合并只覆盖上游已有且符合下载域名筛选条件的条目，不会自动探测新 CDN，也不访问设备日志。

来源：[blackmatrix7 Game.yaml](https://github.com/blackmatrix7/ios_rule_script/blob/master/rule/Clash/Game/Game.yaml)（已归档，见 LICENSE-blackmatrix7），[v2fly Steam](https://github.com/v2fly/domain-list-community/blob/master/data/steam)（选取下载及更新域名，见 LICENSE-v2fly）。游戏全集在原版基础上增加了 Steam 补充规则，修改日期 2026-12-13。上游规则保留原许可。
