========================================
 JeekPano 全景素材放置说明
========================================

把全景素材放入以下子目录（可自行新建子文件夹归类），
启动后点击「刷新素材」即可在列表中看到。

【等距柱状投影图片】 -> panoramas\equirect\
    支持: .jpg .jpeg .png .webp .bmp .gif
    示例: 全景相机(Insta360/GoPro)导出的 2:1 全景照片

【立方体贴图】 -> panoramas\cubemap\
    每组 6 张图片, 同一文件夹下同名前缀 + 面标识, 两种命名均可:
      xxx_0.jpg ~ xxx_5.jpg     (0前 1右 2后 3左 4上 5下)
      xxx_f.jpg xxx_r.jpg xxx_b.jpg xxx_l.jpg xxx_u.jpg xxx_d.jpg
    示例: room_0.jpg room_1.jpg room_2.jpg room_3.jpg room_4.jpg room_5.jpg

【全景视频】 -> panoramas\video\
    支持: .mp4 .webm .mov .m4v
    示例: 全景相机拍摄的视频

【多分辨率全景】 -> panoramas\multires\
    放入 pannellum 多分辨率目录(含 JSON 配置与瓦片), 如:
      mypano\mypano.json
      mypano\1\...  mypano\2\...  (瓦片层级目录)

========================================
 也可以不放入目录: 直接在查看器页面拖拽文件, 或点「打开文件」选择。
 多分辨率(JSON)建议放入 panoramas\multires 目录使用, 拖拽可能因缺少目录信息而加载失败。
========================================
