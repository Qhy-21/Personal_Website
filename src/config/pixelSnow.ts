// 像素雪配置：修改冒号右边的值即可。碎碎念阅读页不会显示特效。
export const pixelSnowConfig = {
  enabled: true, // 特效总开关：true 开启，false 关闭

  settings: {
    density: 0.4,       // 雪花密度：0～1，数值越大越密
    speed: 3,           // 下落速度：建议 0～3，0 不下落
    wind: -2,            // 风力：-2～2，负值偏左，0 无风，正值偏右
    sway: 2,            // 摇摆幅度：建议 0～2，0 不摇摆
    variant: 'snowflake', // 形状：'snowflake' 雪花、'square' 方形、'round' 圆形
    flakeSize: 0.5,       // 雪花大小：0～2，数值越大，大雪花越多
    pixelSize: 3,       // 像素颗粒大小：1～12 的整数，数值越大颗粒越粗
    depth: 1,           // 远近层次：0～1，数值越大，远近差异越明显
    brightness: 1.5,    // 亮度：建议 0～2
    glow: 1,          // 发光强度：建议 0～2，0 不发光
    twinkle: 0,         // 闪烁强度：0～1，0 不闪烁
    fade: 0.1,            // 屏幕边缘淡出：0～1，0 不淡出
    opacity: 1,         // 不透明度：0～1，0 完全透明
    accumulate: true,      // 底部积雪
    mouseInteraction: true, // 鼠标移动时拨开雪花
    intro: true,           // 出场时逐渐显示雪花
  },

  colors: {
    light: '#876f9e', // 白天雪花颜色
    dark: '#e5d7f7',  // 夜间雪花颜色
  },
} as const
