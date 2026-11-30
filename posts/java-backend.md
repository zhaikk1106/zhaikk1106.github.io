---
title: Java 后端开发
date: 2026-11-30
category: 技术
tags: [Java, 后端, Spring Boot]
cover: cover-2
icon: ☕
---

从语言基础到工程落地，梳理一条能真正走通的 Java 后端路线。不追求大而全，只记录自己踩过的顺序。

## 为什么是 Java

选择 Java 不是因为时髦，而是因为它的**工程确定性**：

- 类型系统严格，重构时编译器替你兜底
- 生态成熟，几乎所有问题都有现成方案
- 招聘需求稳定，尤其在金融、电商、企业服务领域

代价也很明确：啰嗦、启动慢、内存占用高。接受这些，就不容易在后面反复动摇。

## 技术栈全景

### 语言基础

不要急着上框架。先把这几块练熟：

| 主题 | 关键点 |
|------|--------|
| 集合框架 | `HashMap` 扩容机制、`ArrayList` 与 `LinkedList` 取舍 |
| 并发 | 线程池参数含义、`synchronized` 与 `ReentrantLock` 差异 |
| JVM | 内存分区、GC 分代、常见 OOM 排查思路 |
| 泛型与反射 | 类型擦除、框架底层的反射调用 |

### Web 框架

Spring Boot 是事实标准。核心其实只有三件事：**依赖注入、AOP、自动装配**。

```java
@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping("/{id}")
    public ResponseEntity<UserVO> get(@PathVariable Long id) {
        return userService.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
}
```

构造器注入优于字段注入：依赖明确、可测、不会出现循环依赖的隐性陷阱。

### 数据库

MySQL 是起点，但真正的分水岭在**索引与事务**：

```sql
-- 联合索引遵循最左前缀，查询条件必须从 user_id 开始才走索引
EXPLAIN SELECT id, amount, created_at
FROM orders
WHERE user_id = 10086 AND status = 1
ORDER BY created_at DESC
LIMIT 20;
```

慢查询先看 `EXPLAIN`，别急着加缓存。索引没建对，缓存只会把问题推迟。

### 中间件

按出现频率排：Redis（缓存/分布式锁）→ 消息队列（解耦/削峰）→ 注册中心（微服务）。

每个都先问一句：**不用它，我的系统会怎样？** 答不上来就先别引入。

## 一个可落地的学习顺序

1. **写得出**：Java 基础 + 一个 CRUD 项目跑通（Spring Boot + MySQL + MyBatis）
2. **写得好**：分层清晰、异常统一处理、参数校验、日志规范
3. **扛得住**：加缓存、加索引、压测、看监控
4. **拆得开**：理解服务边界，再谈微服务，顺序不能反

## 写在最后

后端开发的难点从来不是框架 API，而是**边界与取舍**：什么时候该加锁、什么时候该异步、什么时候该用空间换时间。

框架会换，这些判断力不会。

（本文会随着实践持续修订。）
