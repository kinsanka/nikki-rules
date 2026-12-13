# Nikki 游戏规则

`Game-Steam-Full.yaml` 保留 blackmatrix7 游戏全集并合入下载补丁。`Steam-Download.yaml` 只用于 Steam 下载，避免把商店、社区、其他游戏一起直连。两者都使用 `behavior: classical` 和 `format: yaml`，不是完整的代理配置。

按需合并到现有配置，保留其他过滤项和兜底规则。若已有 game7，替换对应提供者即可，不要重复定义。以下过滤列表适用于 blacklist 模式。

`game7` 含共享 CDN 的域名后缀，会让同后缀的其他业务也使用真实 DNS 解析，不建议整包用于 DIRECT。`SteamDownload` 全部使用 `DOMAIN-SUFFIX`，匹配后缀本身及其子域。同步时将选中的上游精确域名转为后缀，合并已覆盖的子域。`sycontroller.com` 等整个后缀都会直连，可能包含非 Steam 流量。共享平台按子树匹配，例如 `dl.bscstorage.net`、`steampipe.akamaized.net`，不直连整个平台。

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

同步 [UsbEAm 游戏下载助手公开配置](https://www.dogfight360.com/Usbeam/dl2v6_v2.ini) 中 `HostSet.steam_hosts` 的 `domains` 和 `TargetGroup.steam_*` 的 `targets`，去掉端口后作为域名后缀合入两份规则。只取 Steam 入口和调度目标，不执行远程配置，不导入其他平台、IP 或转发指令。若源不可用、条目异常或格式不兼容，同步失败并保留上次发布的规则。

`steam-extra.txt` 也用作固定父域列表。新增节点若已被父域覆盖（例如 `bjxlv4.y.ngaagslb.net` 命中 `ngaagslb.net`），同步时只保留父域。父域下的其他业务也会直连。未覆盖的节点自动按完整主机名生成 `DOMAIN-SUFFIX`，不自动截取最后两段，避免把 `dnsv1.com`、`alikunlun.com` 等整个平台加入直连。需要扩大范围时只需在固定列表中添加对应父域。

来源：[blackmatrix7 Game.yaml](https://github.com/blackmatrix7/ios_rule_script/blob/master/rule/Clash/Game/Game.yaml)（已归档，见 LICENSE-blackmatrix7），[v2fly Steam](https://github.com/v2fly/domain-list-community/blob/master/data/steam)（选取下载及更新域名，见 LICENSE-v2fly）。游戏全集在原版基础上增加了 Steam 补充规则，修改日期 2026-12-13。上游规则保留原许可。
