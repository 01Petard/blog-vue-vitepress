# MacOS如何全局管理文件的默认打开方式？

> 最近装了一大堆软件，结果一些自带编辑器功能的IDE，抢占了系统默认应用打开方式，导致一些我常用的软件的默认打开方式遭到了变更，因此我不得不想个办法全局设置一下，于是我找到了如下的方法。

mac有一个彻底的解决方法，用一个命令行工具 `duti` 就可以批量设置某类文件的默认打开方式。

`duti` 是一个开源 的 macOS 命令行工具，用来查看和管理系统中的**默认应用关联**（UTI / file association）。

核心能力就两件事：

- **查看**：某个扩展名当前用什么程序打开
- **设置**：把某个扩展名改成用指定程序打开

关键特点是：**一行命令，立即生效**，不需要打开"系统设置"点来点去。

它有多大呢？只有几十 KB，比你手机上一张表情包还小。没有界面，没有弹窗，就在后台安安静静地帮你干活。

### 安装

```shell
brew install duti
```

<img src="https://cdn.jsdelivr.net/gh/01Petard/imageURL@main/img/202611181331419.png" alt="image-20261118133137275" style="zoom:33%;" />

## 查看某应用的 Bundle ID

```shell
osascript -e 'id of app "Sublime Text"'
```

<img src="https://cdn.jsdelivr.net/gh/01Petard/imageURL@main/img/202611181333810.png" alt="image-20261118133312774" style="zoom:33%;" />

> 输出：com.sublimetext.4

## 查看某扩展名默认应用

```shell
duti -x json
```

## 设置某扩展名的默认应用

```shell
duti -s com.sublimetext.4 .json all
```

![image-20261118133512644](https://cdn.jsdelivr.net/gh/01Petard/imageURL@main/img/202611181335699.png)

大功告成！🎉

其他的软件思路完全一样，只是 Bundle ID 不同。这里列出几个常用编辑器的 ID，直接替换命令里的 ID 即可：

| 编辑器       | Bundle ID              |
| :----------- | :--------------------- |
| Sublime Text | `com.sublimetext.4`    |
| Typora       | `abnerworks.Typora`    |
| VS Code      | `com.microsoft.VSCode` |

### 需要注意的地方

**HTML 文件改不了：** `.html` 和 `.htm` 文件在 Mac 系统内部有特殊保护，duti 会报一个 `error -54` 的错误，改不了默认打开方式。这是苹果的系统级限制，不是 duti 的问题。好在 HTML 文件默认是浏览器打开，大多数情况下也不需要修改。







