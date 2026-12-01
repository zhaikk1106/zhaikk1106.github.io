---
title: Java 线程池：从参数到实践
date: 2026-12-01
category: 技术
tags: [Java, 并发, 线程池]
cover: cover-2
icon: 🧵
---

线程池是 Java 并发编程里绕不开的一环。这篇文章把它拆开讲清楚：参数含义、创建顺序、拒绝策略、容量估算，以及那些踩过才知道的坑。

## 为什么需要线程池

线程的创建和销毁是有代价的（内存、系统调用、调度延迟）。高并发场景下频繁 `new Thread`，等于让系统反复做热身运动。

线程池的本质是**复用**：任务来了不新建线程，而是丢给池子里等着干活的线程。额外的好处还有两个——

- 控制并发上限，防止系统被压垮
- 任务排队，削峰填谷

## 七个核心参数

`ThreadPoolExecutor` 是唯一正统的构造方式，七个参数每一个都值得理解：

```java
public ThreadPoolExecutor(
    int corePoolSize,          // 核心线程数：常驻线程，默认不回收
    int maximumPoolSize,       // 最大线程数：扩容上限
    long keepAliveTime,        // 非核心线程空闲多久后回收
    TimeUnit unit,             // keepAliveTime 的时间单位
    BlockingQueue<Runnable> workQueue,   // 任务队列：塞不下的任务在这里排队
    ThreadFactory threadFactory,        // 线程工厂：给线程起名字、设优先级
    RejectedExecutionHandler handler    // 拒绝策略：满到塞不下时的处理方式
)
```

### 任务的流转顺序

理解线程池的关键是这条执行链：

1. 任务来了 → 核心线程没满？直接建核心线程执行
2. 核心满了 → 尝试入队排队
3. 队列也满了 → 建非核心线程执行（上限是 `maximumPoolSize`）
4. 连最大线程数都到了 → **执行拒绝策略**

注意顺序是「核心 → 队列 → 扩容」，不是「核心 → 扩容 → 队列」。很多初学者在这里理解反了，导致容量规划出错。

## 一个可运行的完整示例

```java
import java.util.concurrent.*;

public class ThreadPoolDemo {
    public static void main(String[] args) throws InterruptedException {
        ThreadPoolExecutor pool = new ThreadPoolExecutor(
                2,                              // 核心线程 2 个
                4,                              // 最大线程 4 个
                30L, TimeUnit.SECONDS,          // 空闲 30 秒回收
                new ArrayBlockingQueue<>(2),     // 队列容量 2
                new ThreadFactory() {
                    private int count = 1;
                    @Override
                    public Thread newThread(Runnable r) {
                        // 给线程命名：排查问题时能在日志里认出它
                        return new Thread(r, "biz-pool-" + count++);
                    }
                },
                new ThreadPoolExecutor.CallerRunsPolicy()  // 拒绝策略
        );

        // 一次性提交 8 个任务：2 个核心执行 + 2 个排队 + 2 个扩容执行 + 2 个被拒
        for (int i = 1; i <= 8; i++) {
            final int taskId = i;
            try {
                pool.execute(() -> {
                    System.out.printf("[%s] 执行任务 %d%n",
                            Thread.currentThread().getName(), taskId);
                    try { Thread.sleep(500); }
                    catch (InterruptedException e) { Thread.currentThread().interrupt(); }
                });
                System.out.println("任务 " + taskId + " 提交成功");
            } catch (RejectedExecutionException e) {
                System.out.println("任务 " + taskId + " 被拒绝");
            }
        }

        pool.shutdown();
        pool.awaitTermination(5, TimeUnit.SECONDS);
    }
}
```

跑一遍这 8 个任务的归宿：**2 个进核心线程、2 个进队列、2 个由扩容线程执行、2 个触发拒绝**——正好把执行链走完整。

## 四种拒绝策略

| 策略 | 行为 | 适用场景 |
|------|------|----------|
| `AbortPolicy`（默认） | 抛 `RejectedExecutionException` | 需要立刻感知过载 |
| `CallerRunsPolicy` | 谁提交谁自己执行 | 允许提交方减速，起到天然背压 |
| `DiscardPolicy` | 静默丢弃 | 任务完全可丢（如埋点日志） |
| `DiscardOldestPolicy` | 丢掉队头最老的，再重试 | 只在乎最新数据（如行情推送） |

默认的 `AbortPolicy` 适合大多数场景——**过载时宁可报错也别装作没事**。日志类任务丢得起，可以换 `DiscardPolicy`。

## 为什么不建议 Executors 快捷方法

`Executors.newFixedThreadPool` / `newCachedThreadPool` 一行就能建池，但《阿里巴巴 Java 开发手册》强制禁用，原因在源码里：

- `newFixedThreadPool` / `newSingleThreadExecutor`：队列用的 `LinkedBlockingQueue` **无界** → 任务堆积直到 OOM
- `newCachedThreadPool` / `newScheduledThreadPool`：`maximumPoolSize` 是 `Integer.MAX_VALUE` → 线程无限创建
- 工厂方法里**线程都没名字**（`pool-1-thread-1`）→ 出问题查日志全是匿名线程

手动 `new ThreadPoolExecutor`，队列容量、线程数、线程名全部可控。

## 线程数怎么估

经验公式，起点不是终点，最终靠压测校准：

- **CPU 密集型**（计算、加密、序列化）：`线程数 = CPU核数 + 1`
- **IO 密集型**（RPC、数据库、文件）：`线程数 = CPU核数 × (1 + 平均等待时间/平均计算时间)`

一台 8 核机器，任务平均等待 200ms、计算 50ms，则 `8 × (1 + 4) = 40` 个线程左右。在线程池里对应关系是：`corePoolSize` 设成估值，`maximumPoolSize` 留出弹性余量。

## 常见坑清单

- **线程不命名**：出问题只能靠线程编号猜，排查成本翻倍
- **不 shutdown**：池和线程是全局资源，用完不关，应用挂着下不去
- **`shutdown()` vs `shutdownNow()`**：前者等队列里的任务跑完，后者直接中断；优雅停机是先 `shutdown()`，超时后 `shutdownNow()` 兜底
- **队列无界**：拒绝策略永远不会触发，问题被无限推迟，最后以 OOM 的形式爆发
- **ThreadLocal 泄漏**：线程被复用，里面的 ThreadLocal 不清理会一直活着——`finally` 里 `remove()` 是纪律

## 写在最后

线程池的所有设计都指向同一个主题：**在资源有限的世界里管理无限的需求**。队列、上限、拒绝策略，分别对应缓冲、限流、降级——这三个词放到整个后端架构里同样成立。

理解了线程池，就理解了大部分流量治理的思路。
