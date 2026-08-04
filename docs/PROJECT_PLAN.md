# FeiTerm 终端客户端开发计划

## 一、项目概述

### 1. 项目名称

FeiTerm

### 2. 项目定位

FeiTerm 是一款面向开发者和运维人员的现代化桌面终端客户端，重点解决传统终端软件界面复杂、会话管理不直观、功能入口分散、操作步骤过多等问题。

项目首期以 Windows 平台为主要目标，支持本地 PowerShell、CMD、Git Bash、WSL 和系统 SSH。后续逐步加入内置 SSH、SFTP、跳板机、端口转发、分屏、多服务器批量执行等能力。

### 3. 核心目标

1. 界面现代、简洁，减少不必要的按钮和层级。
2. 软件启动快，终端打开速度快。
3. 安装包和运行体积尽可能小。
4. 支持本地终端和远程 SSH。
5. 支持多标签页、会话管理和快捷搜索。
6. 支持中文输入、复制粘贴和常见终端程序。
7. 保持模块化设计，方便后续增加 SFTP、插件和 AI 功能。
8. 避免一开始重复实现复杂的 SSH 和终端协议。

### 4. 非目标

第一阶段暂不实现以下能力：

- 不从零开发终端模拟器。
- 不从零开发 SSH 协议。
- 不实现完整插件市场。
- 不实现账号云同步。
- 不实现多人协作。
- 不支持移动端。
- 不追求首版完全替代 WindTerm、Xshell 或 SecureCRT。
- 不在首版支持所有 Linux 和 macOS 功能。

---

## 二、技术选型

### 1. 桌面框架

采用：

```text
Tauri 2
```

主要原因：

- 使用系统 WebView，不需要打包完整 Chromium。
- 相比 Electron，安装包和内存占用更低。
- Rust 后端适合处理 PTY、进程、网络和文件系统。
- 支持 Windows、Linux 和 macOS。
- 前后端权限可以通过 Capability 进行控制。

### 2. 前端技术

```text
React
TypeScript
Vite
Ant Design
CSS Modules
Zustand
xterm.js
Lucide React
```

各部分职责：

| 技术 | 职责 |
|---|---|
| React | 页面和组件开发 |
| TypeScript | 类型约束 |
| Vite | 开发和构建 |
| Ant Design | 表单、弹窗、树、下拉菜单、通知等 |
| CSS Modules | 标题栏、侧边栏、标签栏、终端区域等自定义样式 |
| Zustand | 全局状态管理 |
| xterm.js | 终端渲染和输入处理 |
| Lucide React | 应用图标 |

Ant Design 主要用于功能型组件，不直接负责整个应用外壳。

以下界面建议自行开发：

- 自定义标题栏
- 会话侧边栏
- 终端标签栏
- 分屏容器
- 状态栏
- 终端悬浮工具栏

### 3. Rust 后端技术

```text
Rust
Tokio
portable-pty
serde
serde_json
thiserror
tracing
uuid
parking_lot
```

后续可以加入：

```text
russh
russh-sftp
sqlx
keyring
```

### 4. 首期 SSH 方案

第一阶段不直接接入 Rust SSH 库，而是调用系统自带的：

```text
ssh.exe
```

通过 PTY 启动：

```text
ssh username@host
```

这样能够直接使用用户已有的：

- `%USERPROFILE%\.ssh\config`
- `known_hosts`
- SSH Agent
- ProxyJump
- ProxyCommand
- 私钥配置
- Host 别名

第二阶段再评估是否开发内置 SSH。

### 5. 本地终端方案

Rust 使用 `portable-pty` 创建伪终端。

Windows 底层使用 ConPTY，支持启动：

```text
PowerShell
PowerShell 7
CMD
Git Bash
WSL
自定义 Shell
```

### 6. 数据存储

第一阶段使用 JSON 文件保存普通配置。

```text
%APPDATA%\FeiTerm\
├─ settings.json
├─ sessions.json
├─ layout.json
└─ logs\
```

后续数据复杂后迁移到 SQLite。

以下内容不能明文存储：

- 登录密码
- 私钥密码
- Token
- API Key

敏感数据应使用 Windows Credential Manager 或 Rust `keyring` 库保存。

---

## 三、整体架构

### 1. 架构分层

```text
React UI
   │
   │ Tauri Command / Channel
   ▼
Rust Application Layer
   │
   ├─ Terminal Manager
   ├─ Session Manager
   ├─ Settings Manager
   ├─ Process Manager
   └─ Storage Manager
   │
   ▼
PTY / SSH / File System / Credential Store
```

### 2. 终端数据流

输入流程：

```text
键盘
  ↓
xterm.js
  ↓
React TerminalView
  ↓
Tauri Command
  ↓
Rust TerminalManager
  ↓
PTY 输入流
  ↓
PowerShell / CMD / SSH
```

输出流程：

```text
PowerShell / CMD / SSH
  ↓
PTY 输出流
  ↓
Rust 异步读取
  ↓
Tauri Channel
  ↓
React
  ↓
xterm.js.write()
```

### 3. 终端会话模型

每一个终端标签页对应一个独立会话。

```typescript
export interface TerminalSession {
  id: string;
  title: string;
  type: "local" | "ssh";
  status: "creating" | "connected" | "disconnected" | "error";
  profileId?: string;
  cwd?: string;
  columns: number;
  rows: number;
  createdAt: number;
}
```

Rust 侧保存真实 PTY 进程：

```rust
pub struct TerminalProcess {
    pub id: String,
    pub child: Box<dyn portable_pty::Child + Send>,
    pub writer: Box<dyn std::io::Write + Send>,
}
```

前端只保存状态和显示信息，不能把真实进程生命周期完全交给 React 组件。

---

## 四、项目目录规划

```text
feiterm/
├─ src/
│  ├─ app/
│  │  ├─ App.tsx
│  │  ├─ AppProvider.tsx
│  │  └─ routes.tsx
│  │
│  ├─ components/
│  │  ├─ titlebar/
│  │  ├─ sidebar/
│  │  ├─ tabbar/
│  │  ├─ statusbar/
│  │  ├─ dialog/
│  │  └─ common/
│  │
│  ├─ features/
│  │  ├─ terminal/
│  │  │  ├─ components/
│  │  │  ├─ hooks/
│  │  │  ├─ services/
│  │  │  ├─ stores/
│  │  │  └─ types/
│  │  ├─ session/
│  │  ├─ settings/
│  │  ├─ command/
│  │  └─ logging/
│  │
│  ├─ stores/
│  │  ├─ terminalStore.ts
│  │  ├─ sessionStore.ts
│  │  ├─ settingsStore.ts
│  │  └─ layoutStore.ts
│  │
│  ├─ services/
│  │  ├─ tauriClient.ts
│  │  ├─ terminalService.ts
│  │  ├─ sessionService.ts
│  │  └─ settingsService.ts
│  │
│  ├─ styles/
│  │  ├─ global.css
│  │  ├─ variables.css
│  │  └─ themes.css
│  │
│  ├─ types/
│  └─ utils/
│
├─ src-tauri/
│  ├─ src/
│  │  ├─ main.rs
│  │  ├─ lib.rs
│  │  ├─ commands/
│  │  │  ├─ terminal_commands.rs
│  │  │  ├─ session_commands.rs
│  │  │  └─ settings_commands.rs
│  │  ├─ terminal/
│  │  │  ├─ mod.rs
│  │  │  ├─ manager.rs
│  │  │  ├─ process.rs
│  │  │  ├─ local.rs
│  │  │  ├─ resize.rs
│  │  │  └─ shell.rs
│  │  ├─ session/
│  │  ├─ storage/
│  │  ├─ security/
│  │  ├─ error/
│  │  └─ utils/
│  ├─ capabilities/
│  ├─ icons/
│  ├─ Cargo.toml
│  └─ tauri.conf.json
│
├─ docs/
│  ├─ PROJECT_PLAN.md
│  ├─ ARCHITECTURE.md
│  ├─ DEVELOPMENT.md
│  └─ CHANGELOG.md
│
├─ package.json
├─ vite.config.ts
├─ tsconfig.json
└─ README.md
```

---

## 五、版本规划

## 第一阶段：项目基础搭建

### 阶段目标

完成一个能够正常启动的 Tauri 桌面应用，建立基础项目结构和代码规范。

### 开发任务

#### 1. 初始化项目

创建 Tauri 2、React、TypeScript、Vite 项目。

安装基础依赖：

```bash
pnpm add antd zustand @xterm/xterm @xterm/addon-fit
pnpm add lucide-react clsx
```

安装开发依赖：

```bash
pnpm add -D eslint prettier
```

Rust 添加：

```text
tokio
portable-pty
serde
serde_json
uuid
thiserror
tracing
```

#### 2. 建立代码规范

配置：

- ESLint
- Prettier
- TypeScript strict
- Rust fmt
- Rust clippy
- Git 提交规范
- `.editorconfig`
- `.gitignore`

#### 3. 建立基础窗口

实现：

- 自定义窗口尺寸
- 最小窗口大小
- 隐藏系统标题栏
- 自定义标题栏
- 最小化按钮
- 最大化按钮
- 关闭按钮
- 双击标题栏最大化
- 拖动标题栏移动窗口

#### 4. 建立主题系统

支持：

- 深色主题
- 浅色主题
- 跟随系统
- 自定义主色
- 紧凑模式

#### 5. 建立错误处理

前端统一错误对象：

```typescript
export interface AppError {
  code: string;
  message: string;
  details?: string;
}
```

Rust 使用 `thiserror`，统一处理：

- PTY 创建失败
- Shell 不存在
- 会话不存在
- 写入失败
- 窗口调整失败
- 配置解析失败

### 验收标准

- Windows 上可以正常启动应用。
- 自定义标题栏按钮工作正常。
- 深浅主题能够切换。
- 应用关闭后没有残留进程。
- 前端构建和 Rust 编译均无错误。
- `cargo clippy` 无严重警告。
- `pnpm build` 可以正常完成。

---

## 第二阶段：本地终端 MVP

### 阶段目标

能够在应用内启动 PowerShell，并完成基本终端交互。

### 开发任务

#### 1. 接入 xterm.js

实现 `TerminalView`：

- 创建 Terminal 实例
- 加载 FitAddon
- 设置字体
- 设置字号
- 设置光标样式
- 设置滚动行数
- 支持主题
- 支持复制粘贴
- 支持中文输入

#### 2. Rust 创建 PTY

实现命令：

```text
create_terminal
write_terminal
resize_terminal
close_terminal
```

输入参数示例：

```typescript
interface CreateTerminalRequest {
  shell: string;
  args: string[];
  cwd?: string;
  env?: Record<string, string>;
  columns: number;
  rows: number;
}
```

#### 3. 建立 TerminalManager

职责：

- 创建 PTY
- 保存会话
- 保存写入流
- 异步读取输出
- 关闭进程
- 调整窗口
- 清理异常会话

建议使用：

```rust
Arc<Mutex<HashMap<String, TerminalProcess>>>
```

但要避免长时间持有锁。

#### 4. 终端输出传输

不能逐字符发送，输出应按 4 KB～32 KB 分块读取，通过 Tauri Channel 或其他流式通信方式发送给前端。

前端接收后调用：

```typescript
terminal.write(data);
```

#### 5. 处理窗口变化

通过 `ResizeObserver` 监听终端容器。

变化后执行：

```typescript
fitAddon.fit();
```

再把新的 `columns` 和 `rows` 发送给 Rust PTY。

需要增加防抖，避免拖动窗口时发送过多 resize 请求。

#### 6. 处理会话关闭

关闭标签时：

1. 前端请求关闭会话。
2. Rust 关闭写入流。
3. 结束子进程。
4. 从 TerminalManager 移除。
5. 释放前端 xterm.js 实例。
6. 移除事件监听。

#### 7. Shell 检测

自动检测：

- Windows PowerShell
- PowerShell 7
- CMD
- Git Bash
- WSL

返回：

```typescript
interface ShellProfile {
  id: string;
  name: string;
  executable: string;
  args: string[];
  icon?: string;
}
```

### 验收标准

必须能够正常运行：

```text
PowerShell
CMD
Git Bash
WSL
```

必须能够正常使用：

```text
cls
dir
ping
java -version
mvn -version
git status
vim
ssh
```

还要验证：

- 中文输入正常。
- 中文输出不乱码。
- ANSI 颜色正常。
- 光标位置正常。
- 调整窗口后内容不严重错位。
- 关闭标签后进程结束。
- 快速连续创建和关闭终端不崩溃。
- 大量日志输出时界面不明显卡顿。

---

## 第三阶段：多标签页和工作区

### 阶段目标

从单终端升级为可以日常使用的多会话终端。

### 开发任务

#### 1. 多标签页

支持：

- 新建标签
- 关闭标签
- 切换标签
- 中键关闭
- 双击重命名
- 标签右键菜单
- 关闭其他标签
- 关闭右侧标签
- 恢复最近关闭标签

#### 2. 标签状态

标签显示：

- 本地 Shell 类型
- SSH 主机名称
- 连接中状态
- 已断开状态
- 错误状态
- 进程繁忙提示
- 未读输出提示

#### 3. 快捷键

| 快捷键 | 功能 |
|---|---|
| Ctrl+Shift+T | 新建终端 |
| Ctrl+Shift+W | 关闭终端 |
| Ctrl+Tab | 下一个标签 |
| Ctrl+Shift+Tab | 上一个标签 |
| Alt+1～9 | 切换标签 |
| Ctrl+Shift+P | 命令面板 |
| Ctrl+, | 打开设置 |
| Ctrl+Shift+F | 搜索终端内容 |
| Ctrl+Shift+C | 复制 |
| Ctrl+Shift+V | 粘贴 |

#### 4. 工作区恢复

保存：

- 已打开标签
- 每个标签的 Shell 类型
- 活动标签
- 窗口尺寸
- 侧边栏宽度
- 主题
- 最近目录

重新启动应用后，可以选择恢复上次工作区。本地进程本身不恢复，只重新创建对应 Shell。

### 验收标准

- 能同时打开至少 10 个终端。
- 标签切换无明显延迟。
- 切换标签不会重新创建终端。
- 非活动终端仍然能够接收输出。
- 应用关闭时所有 PTY 均被清理。
- 快捷键不会和终端输入产生严重冲突。

---

## 第四阶段：会话管理

### 阶段目标

增加类似 WindTerm 的会话树，但保持操作简洁。

### 会话模型

```typescript
interface SessionProfile {
  id: string;
  name: string;
  type: "local" | "ssh";
  groupId?: string;
  host?: string;
  port?: number;
  username?: string;
  shell?: string;
  args?: string[];
  cwd?: string;
  startupCommand?: string;
  encoding?: string;
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
}
```

### 开发任务

#### 1. 会话侧边栏

支持：

- 收藏会话
- 最近会话
- 会话分组
- 搜索会话
- 新建会话
- 编辑会话
- 删除会话
- 复制会话
- 拖拽排序

#### 2. 会话编辑器

本地会话字段：

- 名称
- Shell
- 启动参数
- 默认目录
- 环境变量
- 启动命令
- 字体
- 主题

SSH 会话字段：

- 名称
- 主机
- 端口
- 用户名
- SSH 配置别名
- 启动命令
- 连接超时
- Keepalive
- 终端类型

#### 3. 搜索体验

支持按以下内容搜索：

- 会话名称
- 主机地址
- 用户名
- 分组名称
- 标签

搜索结果中支持键盘选择和回车连接。

### 验收标准

- 创建、修改、删除会话正常。
- 重启应用后会话仍然存在。
- 会话数据损坏时应用不直接崩溃。
- 搜索 1,000 个会话时仍能快速响应。
- 删除操作有确认或撤销机制。

---

## 第五阶段：系统 SSH 接入

### 阶段目标

通过系统 `ssh.exe` 实现远程终端。

### 实现方式

调用：

```bash
ssh user@host -p 22
```

或者：

```bash
ssh config-alias
```

将 SSH 作为 PTY 子进程运行。

### 开发任务

#### 1. SSH 配置检测

读取：

```text
%USERPROFILE%\.ssh\config
```

解析常用字段：

- Host
- HostName
- User
- Port
- IdentityFile
- ProxyJump

首版可以只用于展示和生成命令，不必完整实现 OpenSSH 所有语法。

#### 2. 连接状态识别

需要识别：

- 正在连接
- 密码输入
- 首次 Host Key 确认
- 连接成功
- 认证失败
- 网络断开
- 主机无法访问

不能只依赖文本判断，首版可以结合进程状态和部分常见输出进行提示。

#### 3. 自动重连

自动重连必须是用户可选项。

配置：

- 最大重试次数
- 重试间隔
- 仅网络断开时重连

禁止认证失败后无限重连。

#### 4. 快速连接

在顶部搜索框输入：

```text
root@192.168.1.10
```

按回车即可创建临时 SSH 会话。

### 验收标准

- 支持密码登录。
- 支持私钥登录。
- 支持 `.ssh/config`。
- 支持 ProxyJump。
- 支持 SSH Agent。
- 首次连接可以处理 Host Key 提示。
- SSH 退出后标签显示断开状态。
- 断开后可以点击重新连接。

---

## 第六阶段：设置中心

### 阶段目标

提供统一、简洁的设置界面。

### 设置分类

#### 外观

- 深色、浅色、跟随系统
- 主题色
- 界面缩放
- 紧凑模式
- 侧边栏位置
- 动画开关

#### 终端

- 字体
- 字号
- 行高
- 字间距
- 光标样式
- 光标闪烁
- 滚动缓冲区
- 复制行为
- 右键行为
- 粘贴确认
- 默认 Shell

#### 会话

- 默认工作目录
- 启动时行为
- 恢复上次标签
- 最近会话数量
- 自动关闭已退出标签

#### SSH

- 默认端口
- 连接超时
- Keepalive
- 系统 SSH 路径
- SSH 配置文件路径

#### 快捷键

- 查看快捷键
- 修改快捷键
- 检测冲突
- 恢复默认值

### 验收标准

- 修改设置后立即生效或明确提示重启。
- 无效配置不能写入。
- 配置文件缺失时能够自动生成默认配置。
- 配置升级时支持版本迁移。

---

## 第七阶段：命令面板和快捷命令

### 阶段目标

提升日常操作效率。

### 命令面板

按下 `Ctrl+Shift+P` 后可以搜索：

- 新建 PowerShell
- 新建 CMD
- 新建 SSH
- 打开设置
- 清空终端
- 重命名标签
- 关闭其他标签
- 打开日志目录
- 切换主题
- 切换侧边栏

### 快捷命令

支持保存：

- 查看 Java 进程
- 查看端口占用
- 查看磁盘空间
- 查看 Docker 容器
- 查看系统日志
- Git 状态
- Maven 打包
- Gradle 构建

命令模型：

```typescript
interface CommandSnippet {
  id: string;
  name: string;
  command: string;
  description?: string;
  group?: string;
  variables?: CommandVariable[];
}
```

支持参数模板：

```text
kill -9 {{pid}}
docker logs -f {{container}}
ssh {{user}}@{{host}}
```

执行前弹出参数输入框。

### 验收标准

- 命令面板搜索响应快速。
- 支持键盘全程操作。
- 快捷命令可以编辑和删除。
- 危险命令执行前可以设置二次确认。
- 命令参数不会未经处理直接拼接到危险上下文。

---

## 第八阶段：日志和搜索

### 阶段目标

支持终端内容搜索和可选日志记录。

### 开发任务

#### 1. 终端搜索

支持：

- 当前终端搜索
- 大小写匹配
- 正则表达式
- 上一个、下一个结果
- 高亮所有结果

#### 2. 会话日志

支持：

- 手动开启
- 自动开启
- 按日期分目录
- 文件名包含会话名和时间
- 纯文本日志
- ANSI 原始日志可选

#### 3. 日志性能

日志写入必须异步处理。

```text
PTY 输出
  ├─ 发送到前端
  └─ 写入日志队列
          ↓
      后台批量写盘
```

### 验收标准

- 开启日志后终端输出无明显卡顿。
- 日志目录可配置。
- 会话结束后日志文件正常关闭。
- 非法文件名自动处理。
- 磁盘写入失败时给出提示，但不能导致终端崩溃。

---

## 第九阶段：SFTP

### 阶段目标

提供简单、高效的远程文件管理。首版 SFTP 不追求做成完整文件管理器。

### 功能范围

- 查看远程目录
- 查看本地目录
- 上传文件
- 下载文件
- 创建目录
- 删除文件
- 重命名
- 刷新目录
- 显示传输进度
- 取消传输
- 失败重试

### 实现选择

如果继续使用系统 SSH，可以考虑先调用：

```text
sftp.exe
scp.exe
```

但交互和进度控制比较困难。

正式版本建议接入：

```text
russh
russh-sftp
```

### 验收标准

- 大文件上传下载正常。
- 中文文件名正常。
- 网络断开后任务进入失败状态。
- 取消任务后资源被清理。
- 不允许路径穿越。
- 删除远程文件需要确认。

---

## 第十阶段：分屏和高级工作区

### 阶段目标

支持一个窗口同时查看多个终端。

### 分屏能力

支持：

- 水平分屏
- 垂直分屏
- 关闭分屏
- 调整比例
- 在分屏间移动标签
- 聚焦下一个面板
- 最大化当前面板

布局模型可以使用树结构：

```typescript
type LayoutNode =
  | {
      type: "terminal";
      sessionId: string;
    }
  | {
      type: "split";
      direction: "horizontal" | "vertical";
      ratio: number;
      children: [LayoutNode, LayoutNode];
    };
```

### 验收标准

- 分屏后每个终端尺寸能够正确更新。
- 拖动分隔条时不会大量触发无效请求。
- 关闭一个分屏后布局自动合并。
- 工作区布局可以保存和恢复。

---

## 六、UI 设计规范

### 1. 总体原则

界面设计遵循：

- 信息密度适中
- 操作入口明确
- 减少多层弹窗
- 常用功能一到两步完成
- 尽量支持键盘操作
- 不堆叠大量工具栏按钮
- 终端区域始终占据主要空间

### 2. 页面结构

```text
┌───────────────────────────────────────────────┐
│ 标题栏     搜索框                    设置  窗口 │
├────────────┬──────────────────────────────────┤
│ 会话侧栏   │ 标签栏                           │
│            ├──────────────────────────────────┤
│ 收藏       │                                  │
│ 最近       │          终端工作区              │
│ 分组       │                                  │
│            │                                  │
│            ├──────────────────────────────────┤
│            │ 状态栏                           │
└────────────┴──────────────────────────────────┘
```

### 3. 尺寸建议

```text
标题栏高度：36px
标签栏高度：34px
状态栏高度：24px
侧边栏默认宽度：240px
侧边栏最小宽度：180px
控件高度：28px～32px
圆角：6px
```

### 4. 动画原则

只在以下地方使用短动画：

- 侧边栏展开
- 弹窗出现
- 标签切换指示
- 菜单展开
- 状态变化

终端内容、窗口缩放和大量日志输出不使用复杂动画。

---

## 七、性能目标

### 1. 启动性能

目标：

- 冷启动尽量控制在 2 秒以内。
- 热启动尽量控制在 1 秒以内。
- 首屏不加载 SFTP、日志分析等非必要模块。

### 2. 内存目标

空应用目标：

```text
尽量低于 100 MB
```

单个普通终端打开后，根据 WebView 和滚动缓冲区实际情况控制增长。

### 3. 输出性能

测试命令：

```bash
seq 1 100000
```

Windows 可以使用 PowerShell：

```powershell
1..100000
```

检查：

- UI 是否卡死
- 输入是否明显延迟
- 内存是否持续上涨
- 切换标签是否流畅

### 4. 前端优化

- SFTP、设置、日志页面使用懒加载。
- Zustand Store 按领域拆分。
- 避免全局 Store 每次输出都更新。
- 终端输出直接写入 xterm.js，不进入 React State。
- 避免每个字符触发 React 渲染。
- Ant Design 组件按需使用。
- 不引入 Ant Design Pro。

### 5. Rust 优化

- PTY 输出按块读取。
- 不在异步任务中进行长时间阻塞。
- 不长时间持有全局锁。
- 会话关闭时确保线程、进程和流被释放。
- 日志落盘使用缓冲和批处理。

---

## 八、安全要求

### 1. 命令执行

所有外部命令必须使用参数数组，不直接拼接 Shell 字符串。

优先：

```rust
Command::new(program).args(args)
```

避免：

```rust
Command::new("cmd").arg("/C").arg(user_input)
```

### 2. 密码保存

禁止将密码写入：

```text
settings.json
sessions.json
日志文件
前端 localStorage
调试日志
```

### 3. SSH 安全

- 不默认忽略 Host Key。
- Host Key 变化时必须警告。
- 私钥路径需要进行存在性检查。
- 日志中隐藏密码和敏感参数。

### 4. Tauri 权限

仅开放必要权限：

- 窗口操作
- 配置目录读写
- 子进程启动
- 剪贴板
- 指定文件选择

禁止默认开放整个文件系统和任意 Shell 执行能力。

---

## 九、测试计划

### 1. 单元测试

前端测试：

- Store 状态变化
- 会话数据转换
- 快捷键解析
- 配置迁移
- 布局树操作

Rust 测试：

- Shell 检测
- 会话创建参数
- 配置读写
- 错误转换
- 路径处理
- 会话清理

### 2. 集成测试

重点测试：

- 创建 PowerShell
- 写入命令
- 接收输出
- 调整窗口
- 关闭会话
- 连续创建多个会话
- SSH 连接和断开

### 3. 手工测试清单

终端程序：

```text
PowerShell
CMD
Git Bash
WSL
Vim
Neovim
Java
Maven
Gradle
Git
SSH
Docker
```

输入内容：

```text
中文
Emoji
长命令
多行粘贴
Ctrl+C
Ctrl+D
Ctrl+Z
方向键
Tab
Home
End
```

场景：

- 窗口最大化
- 窗口快速缩放
- 高 DPI
- 多显示器
- 系统休眠恢复
- 网络断开
- SSH 进程异常退出
- 应用强制关闭
- 同时打开 20 个终端

---

## 十、发布计划

### 1. Alpha 版本

包含：

- 本地 PowerShell
- CMD
- Git Bash
- WSL
- 多标签页
- 基础设置
- 深浅主题

Alpha 阶段主要验证架构和稳定性。

### 2. Beta 版本

增加：

- 会话管理
- 系统 SSH
- 快捷命令
- 搜索
- 日志
- 工作区恢复

Beta 阶段开始日常使用和收集问题。

### 3. 1.0 版本

包含：

- 稳定本地终端
- 稳定 SSH
- 会话管理
- 多标签页
- 分屏
- 命令面板
- 日志
- 设置中心
- 自动更新
- 安装包和便携版

SFTP 可以根据开发进度放在 1.0 或 1.1。

---

## 十一、建议开发顺序

严格按照以下顺序推进：

```text
1. Tauri 项目启动
2. 自定义窗口和标题栏
3. xterm.js 静态终端
4. Rust PTY
5. PowerShell 输入输出
6. Resize
7. 会话关闭和资源清理
8. 多标签页
9. 设置和主题
10. Shell 自动检测
11. 会话保存
12. 系统 SSH
13. 命令面板
14. 日志和搜索
15. 分屏
16. SFTP
```

不要在本地终端还不稳定时开发：

- SFTP
- 插件系统
- AI
- 云同步
- 多服务器批量执行

---

## 十二、第一批开发任务

### Task 001：初始化项目

目标：创建可以正常启动的 Tauri 2 + React 项目。

完成条件：

- 应用可以启动。
- React 页面正常显示。
- Ant Design 正常使用。
- Rust 命令能够被前端调用。
- Windows 安装包能够构建。

### Task 002：自定义应用框架

目标：完成标题栏、侧边栏、标签栏和终端区域布局。

完成条件：

- 标题栏可以拖动窗口。
- 最小化、最大化和关闭正常。
- 侧边栏可以折叠。
- 主界面没有明显布局抖动。

### Task 003：接入 xterm.js

目标：在终端区域显示一个静态终端。

完成条件：

- 可以显示 ANSI 彩色文本。
- 可以输入内容。
- ResizeObserver 正常工作。
- 组件销毁后没有重复监听。

### Task 004：实现 Rust PTY

目标：通过 portable-pty 启动 PowerShell。

完成条件：

- Rust 能启动 PowerShell。
- 能向 PowerShell 写入命令。
- 能读取 PowerShell 输出。
- 能关闭 PowerShell。
- 能调整终端尺寸。

### Task 005：打通前后端终端流

目标：在 xterm.js 中真正使用 PowerShell。

完成条件：

- 输入 `dir` 能显示结果。
- 输入 `java -version` 能显示结果。
- Ctrl+C 可以中断命令。
- 中文输入输出正常。
- 窗口变化后布局正常。

### Task 006：实现多标签页

目标：同时运行多个独立终端。

完成条件：

- 可以创建多个终端。
- 每个标签有独立进程。
- 标签切换不丢失内容。
- 关闭标签时对应进程被结束。

### Task 007：实现设置保存

目标：保存主题、字体和默认 Shell。

完成条件：

- 重启后配置保留。
- 配置文件损坏时恢复默认配置。
- 设置修改能够及时生效。

### Task 008：接入系统 SSH

目标：能够通过应用连接远程服务器。

完成条件：

- 支持 `ssh user@host`。
- 支持 `.ssh/config` 别名。
- 支持密码和私钥。
- 断开后状态正确显示。

---

## 十三、项目完成判断

MVP 达到以下条件即可公开测试：

- 安装和启动正常。
- 可以稳定运行 PowerShell、CMD、Git Bash 和 WSL。
- 可以使用系统 SSH 连接服务器。
- 支持多个标签页。
- 支持会话保存。
- 支持字体和主题设置。
- 支持复制粘贴和窗口缩放。
- 长时间运行没有明显内存泄漏。
- 关闭应用后没有残留 PTY 或 SSH 进程。
- 界面可以仅通过键盘完成主要操作。

项目第一版不需要拥有最多的功能，重点是：

```text
启动快
连接快
操作少
界面干净
终端稳定
```
