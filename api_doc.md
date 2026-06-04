# 模型api

内网端口：http://<LLM_PROXY_HOST>
公网端口：http://<LLM_PROXY_PUBLIC_HOST>
api-key：<YOUR_API_KEY>

## deepseek

curl -X "POST" "https://<LLM_PROXY_HOST>/api/fai/v1/chat/completions" \
     -H 'Content-Type: application/json' \
     -H 'Authorization: Bearer fai-2-***-******' \
     -d $'{
  "messages": [
    {
      "content": "hi",
      "role": "user"
    }
  ],
  "model": "dashscope/deepseek-v4-flash",
  "reasoning_effort": "high",
  "thinking": {
    "type": "enabled"
  },
  "stream": true
}'

curl -X "POST" "https://<LLM_PROXY_HOST>/api/fai/v1/chat/completions" \
     -H 'Content-Type: application/json' \
     -H 'Authorization: Bearer fai-2-***-******' \
     -d $'{
  "messages": [
    {
      "content": "hi",
      "role": "user"
    }
  ],
  "model": "dashscope/deepseek-v4-pro",
  "reasoning_effort": "high",
  "thinking": {
    "type": "enabled"
  },
  "stream": true
}'

## gpt

curl -X "POST" "https://<LLM_PROXY_HOST>/api/fai/v1/chat/completions" \
     -H 'Content-Type: application/json;charset=UTF-8' \
     -H 'Authorization: Bearer fai-2-***-******' \
     -d $'{
  "model": "gpt-5.5",
  "stream": true,
  "messages": [
    {
      "content": "hi",
      "role": "user"
    }
  ]
}'

## gemini

curl -X "POST" "https://<LLM_PROXY_HOST>/api/fai/v1/chat/completions" \
     -H 'Content-Type: application/json' \
     -H 'Authorization: Bearer fai-2-***-******' \
     -d $'{
  "model": "gemini-3.5-flash",
  "stream": true,
  "messages": [
    {
      "content": "hi",
      "role": "user"
    }
  ]
}'

curl -X "POST" "https://<LLM_PROXY_HOST>/api/fai/v1/chat/completions" \
     -H 'Content-Type: application/json' \
     -H 'Authorization: Bearer fai-2-***-******' \
     -d $'{
  "model": "gemini-3.1-pro-preview",
  "stream": true,
  "messages": [
    {
      "content": "hi",
      "role": "user"
    }
  ]
}'

## nano-banana

curl -X "POST" "https://<LLM_PROXY_HOST>/api/fai/v1/chat/completions" \
     -H 'Content-Type: application/json;charset=UTF-8' \
     -H 'Authorization: Bearer fai-2-***-******' \
     -d $'{
  "model": "gemini-3.1-flash-image-preview",
  "messages": [
    {
      "role": "user",
      "content": "Create a picture of a nano banana dish in a fancy restaurant with a Gemini theme"
    }
  ],
  "modalities":["TEXT","IMAGE"]
}'

curl -X "POST" "https://<LLM_PROXY_HOST>/api/fai/v1/chat/completions" \
     -H 'Content-Type: application/json' \
     -H 'Authorization: Bearer fai-2-***-******' \
     -d $'{
  "messages": [
    {
      "role": "user",
      "content": [
        {
          "type": "text",
          "text": "画一只小猫和以下图片结合"
        },
        {
          "type": "image_url",
          "image_url": {
            "url": "https://idealab-platform.oss-accelerate.aliyuncs.com/20231125/33808fdb-10ad-428c-8a76-11532ad93b15_idealab2.png?Expires=4102329600&OSSAccessKeyId=LTAI5tFJF3QLwHzEmkhLs9dB&Signature=YcbZrM98pHRRMd%2BGFaI2OiFf8Z8%3D",
            "detail": "high"
          }
        }
      ]
    }
  ],
  "modalities": [
    "TEXT",
    "IMAGE"
  ],
  "model": "gemini-3-pro-image-preview",
  "extendParams": {
    "imageConfig": {
      "aspectRatio": "1:1",
      "imageSize": "2K",
      "imageOutputOptions": {
        "mimeType": "image/png"
      }
    }
  }
}'

## gpt iamge 2

curl -X "POST" "https://<LLM_PROXY_HOST>/api/openai/v1/images/generations" \
     -H 'Content-Type: application/json' \
     -H 'Authorization: Bearer fai-2-***-******' \
     -d $'{
  "prompt": "画一只小猫",
  "output_compression": 100,
  "output_format": "png",
  "model": "gpt-image-2",
  "size": "1024x1024",
  "n": 1,
  "quality": "low"
}'

curl -X "POST" "https://<LLM_PROXY_HOST>/api/openai/v1/images/edits" \
     -H 'Content-Type: multipart/form-data; charset=utf-8; boundary=__X_PAW_BOUNDARY__' \
     -F "model=gpt-image-2" \
     -F "prompt=Create a lovely gift basket with these four items in it" \
     -F "size=1024x1024" \
     -F "quality=low" \
     -F "output_compression=100" \
     -F "output_format=png" \
     -F "n=1" \
     -F "image[]=@body-lotion.png" \
     -F "image[]=@bath-bomb.png" \
     -F "image[]=@incense-kit.png" \
     -F "image[]=@soap.png"

## qwen

curl -X 'POST' 'https://<LLM_PROXY_HOST>/api/dashscope/v1/services/aigc/multimodal-generation/generation' \
     -H 'Content-Type: application/json' \
     -H 'Authorization: Bearer fai-2-***-******' \
     -H 'X-DashScope-SSE: enable' \
     -d $'{
  "model": "qwen3.6-plus",
  "input": {
    "messages": [
      {
        "role": "user",
        "content": "介绍一下你自己"
      }
    ]
  },
  "parameters": {
    "enable_thinking": false
  }
}'

## qwen vl

curl -X "POST" "https://<LLM_PROXY_HOST>/api/dashscope/v1/services/aigc/multimodal-generation/generation" \
     -H 'Content-Type: application/json' \
     -H 'Authorization: Bearer fai-2-***-******' \
     -H 'X-DashScope-SSE: enable' \
     -d $'{
    "model": "qwen3-vl-flash",
    "input":{
        "messages":[
            {
                "role": "user",
                "content": [
                    {"image": "https://dashscope.oss-cn-beijing.aliyuncs.com/images/dog_and_girl.jpeg"},
                    {"image": "https://dashscope.oss-cn-beijing.aliyuncs.com/images/tiger.png"},
                    {"image": "https://dashscope.oss-cn-beijing.aliyuncs.com/images/rabbit.png"},
                    {"text": "这些是什么?"}
                ]
            }
        ]
    }
}'

## wan2.7视频生成：支持首尾帧

### 调用

curl -X "POST" "https://<LLM_PROXY_HOST>/api/dashscope/v1/services/aigc/video-generation/video-synthesis" \
     -H 'Content-Type: application/json' \
     -H 'Authorization: Bearer fai-2-***-******' \
     -H 'X-Dashscope-Async: enable' \
     -d $'{
  "model": "wan2.7-i2v",
  "input": {
    "media": [
      {
                "type": "first_frame",
                "url": "https://wanx.alicdn.com/material/20250318/first_frame.png"
            },
            {
                "type": "last_frame",
                "url": "https://wanx.alicdn.com/material/20250318/last_frame.png"
            },
      {
        "type": "driving_audio",
        "url": "https://help-static-aliyun-doc.aliyuncs.com/file-manage-files/zh-CN/20250925/ozwpvi/rap.mp3"
      }
    ],
    "prompt": "一幅都市奇幻艺术的场景。一个充满动感的涂鸦艺术角色。一个由喷漆所画成的少年，正从一面混凝土墙上活过来。他一边用极快的语速演唱一首英文rap，一边摆着一个经典的、充满活力的说唱歌手姿势。场景设定在夜晚一个充满都市感的铁路桥下。灯光来自一盏孤零零的街灯，营造出电影般的氛围，充满高能量和惊人的细节。视频的音频部分完全由rap构成，没有其他对话或杂音。"
  },
  "parameters": {
    "prompt_extend": true,
    "watermark": true,
    "resolution": "720P",
    "duration": 10
  }
}'

### 查询

curl "https://<LLM_PROXY_HOST>/api/dashscope/v1/tasks/{task_id}" \
     -H 'Content-Type: application/json' \
     -H 'Authorization: Bearer fai-2-***-******'

## happyhorse 视频生成

### 创建任务

curl -X "POST" "https://<LLM_PROXY_HOST>/api/dashscope/v1/services/aigc/video-generation/video-synthesis" \
     -H 'Content-Type: application/json' \
     -H 'Authorization: Bearer fai-2-***-******' \
     -H 'X-Dashscope-Async: enable' \
     -d $'{
  "model": "happyhorse-1.0-t2v",
  "input": {
    "prompt": "一座由硬纸板和瓶盖搭建的微型城市，在夜晚焕发出生机。一列硬纸板火车缓缓驶过，小灯点缀其间，照亮前路。"
  },
  "parameters": {
    "resolution": "720P",
    "ratio": "16:9",
    "duration": 5,

    "watermark": false
  }
}'

### 查询结果

curl "https://<LLM_PROXY_HOST>/api/dashscope/v1/tasks/${task_id}" \
     -H 'Content-Type: application/json' \
     -H 'Authorization: Bearer fai-2-***-******'

### 创建任务

curl -X "POST" "https://<LLM_PROXY_HOST>/api/dashscope/v1/services/aigc/video-generation/video-synthesis" \
     -H 'Content-Type: application/json' \
     -H 'Authorization: Bearer fai-2-***-******' \
     -H 'X-Dashscope-Async: enable' \
     -d $'{
  "model": "happyhorse-1.0-i2v",
  "input": {
    "media": [
      {
        "type": "first_frame",
        "url": "https://cdn.translate.alibaba.com/r/wanx-demo-1.png"
      }
    ],
    "prompt": "一只猫在草地上奔跑"
  },
  "parameters": {
    "resolution": "720P",
    "duration": 5,

"watermark": false

  }
}'

### 查询结果

curl "https://<LLM_PROXY_HOST>/api/dashscope/v1/tasks/${task_id}" \
     -H 'Content-Type: application/json' \
     -H 'Authorization: Bearer fai-2-***-******'

### 创建任务

curl -X "POST" "https://<LLM_PROXY_HOST>/api/dashscope/v1/services/aigc/video-generation/video-synthesis" \
     -H 'Content-Type: application/json' \
     -H 'Authorization: Bearer fai-2-***-******' \
     -H 'X-Dashscope-Async: enable' \
     -d $'{
  "model": "happyhorse-1.0-r2v",
  "input": {
    "media": [
      {
        "type": "reference_image",
        "url": "https://help-static-aliyun-doc.aliyuncs.com/file-manage-files/zh-CN/20260424/mvzfud/hh-v2v-girl.jpg"
      },
      {
        "type": "reference_image",
        "url": "https://help-static-aliyun-doc.aliyuncs.com/file-manage-files/zh-CN/20260424/fvuihk/hh-v2v2-folding-fan.jpg"
      },
      {
        "type": "reference_image",
        "url": "https://help-static-aliyun-doc.aliyuncs.com/file-manage-files/zh-CN/20260424/imerii/hh-v2v-earrings.jpg"
      }
    ],
    "prompt": "[Image 1]中身着红色旗袍的女性，镜头先以侧面中景勾勒旗袍修身剪裁与S型曲线，随即切换至低角度仰拍，捕捉她轻抬玉手展开[Image 2]中的折扇的同时，[Image 3]中的流苏耳坠随头部转动轻盈摆动的细节，最后推近至面部特写，定格在她指尖轻点扇骨、眼波流转间的含蓄风情，多视角全方位展现东方韵味。"
  },
  "parameters": {
    "resolution": "720P",
    "ratio": "16:9",
    "duration": 5,

"watermark": false

  }
}'

### 查询结果

curl "https://<LLM_PROXY_HOST>/api/dashscope/v1/tasks/${task_id}" \
     -H 'Content-Type: application/json' \
     -H 'Authorization: Bearer fai-2-***-******'

## 语音合成qwen-tts

curl -X POST 'https://<LLM_PROXY_HOST>/api/dashscope/v1/services/aigc/multimodal-generation/generation' \
-H "Authorization: Bearer fai-2-***-******" \
-H 'Content-Type: application/json' \
-d '{
    "model": "qwen-tts",
    "input": {
        "text": "那我来给大家推荐一款T恤，这款呢真的是超级好看，这个颜色呢很显气质，而且呢也是搭配的绝佳单品，大家可以闭眼入，真的是非常好看，对身材的包容性也很好，不管啥身材的宝宝呢，穿上去都是很好看的。推荐宝宝们下单哦。",
        "voice": "Chelsie"
    }
}'

curl -X POST 'https://<LLM_PROXY_HOST>/api/dashscope/v1/services/aigc/multimodal-generation/generation' \
-H "Authorization: Bearer fai-2-***-******" \
-H 'Content-Type: application/json' \
-d '{
    "model": "qwen3-tts-instruct-flash",
    "input": {
        "text": "那我来给大家推荐一款T恤，这款呢真的是超级好看，这个颜色呢很显气质，而且呢也是搭配的绝佳单品，大家可以闭眼入，真的是非常好看，对身材的包容性也很好，不管啥身材的宝宝呢，穿上去都是很好看的。推荐宝宝们下单哦。",
        "voice": "Chelsie"
    }
}'

# 搜索接口

import requests
import json

## ===================== 配置 =====================

API_URL = "https://open.feedcoopapi.com/search_api/web_search"
API_KEY = "Bearer <YOUR_SEARCH_API_KEY>"
HEADERS = {
    "Content-Type": "application/json",
    "Authorization": API_KEY,
}

## ===================== Web 搜索 =====================

def web_search(query, count=10, need_summary=True, time_range="",
               need_content=True, need_url=False, sites="", block_hosts="",
               auth_info_level=0, query_rewrite=False, content_formats="text"):
    """Web 搜索（SearchType=web）"""
    payload = {
        "Query": query,
        "SearchType": "web",
        "Count": count,
        "Filter": {
            "NeedContent": need_content,
            "NeedUrl": need_url,
            "Sites": sites,
            "BlockHosts": block_hosts,
            "AuthInfoLevel": auth_info_level,
        },
        "NeedSummary": need_summary,
        "TimeRange": time_range,
        "QueryControl": {
            "QueryRewrite": query_rewrite,
        },
        "ContentFormats": content_formats,
    }
    response = requests.post(API_URL, headers=HEADERS, json=payload)
    response.raise_for_status()
    return response.json()

## ===================== Web 搜索-总结版 =====================

def web_search_summary(query, count=10, time_range="",
                       need_content=True, need_url=False, sites="",
                       block_hosts="", query_rewrite=False):
    """Web 搜索总结版（SearchType=web_summary），自动开启 NeedSummary"""
    payload = {
        "Query": query,
        "SearchType": "web_summary",
        "Count": count,
        "Filter": {
            "NeedContent": need_content,
            "NeedUrl": need_url,
            "Sites": sites,
            "BlockHosts": block_hosts,
        },
        "NeedSummary": True,
        "TimeRange": time_range,
        "QueryControl": {
            "QueryRewrite": query_rewrite,
        },
    }
    response = requests.post(API_URL, headers=HEADERS, json=payload)
    response.raise_for_status()
    return response.json()

## ===================== 图片搜索 =====================

def image_search(query, count=5, image_width_min=None, image_height_min=None,
                 image_width_max=None, image_height_max=None,
                 image_shapes=None, query_rewrite=False):
    """
    图片搜索（SearchType=image）

    Args:
        query: 搜索关键词
        count: 返回条数，最多5条
        image_width_min: 最小宽度
        image_height_min: 最小高度
        image_width_max: 最大宽度
        image_height_max: 最大高度
        image_shapes: 允许的形状列表，可选值：横长方形、竖长方形、方形
        query_rewrite: 是否开启Query改写
    """
    payload = {
        "Query": query,
        "SearchType": "image",
        "Count": min(count, 5),  # 图片搜索最多5条
    }
    
    # 构建图片过滤条件（只添加非空参数）
    img_filter = {}
    if image_width_min is not None:
        img_filter["ImageWidthMin"] = image_width_min
    if image_height_min is not None:
        img_filter["ImageHeightMin"] = image_height_min
    if image_width_max is not None:
        img_filter["ImageWidthMax"] = image_width_max
    if image_height_max is not None:
        img_filter["ImageHeightMax"] = image_height_max
    if image_shapes:
        img_filter["ImageShapes"] = image_shapes
    if img_filter:
        payload["Filter"] = img_filter
    
    payload["QueryControl"] = {"QueryRewrite": query_rewrite}
    
    response = requests.post(API_URL, headers=HEADERS, json=payload)
    response.raise_for_status()
    return response.json()

## ===================== 入口 =====================

if __name__ == "__main__":
    # Web 搜索示例
    print("=== Web 搜索 ===")
    result = web_search("深圳明天天气")
    print(json.dumps(result, ensure_ascii=False, indent=2))

    # 图片搜索示例
    print("\n=== 图片搜索 ===")
    img_result = image_search("杭州西湖", count=3)
    print(json.dumps(img_result, ensure_ascii=False, indent=2))

# 高德服务

高德API文档
https://lbs.amap.com/api/webservice/guide/api/georegeo
appkey：<YOUR_AMAP_APPKEY>

# oss存储服务

OSS_ACCESS_KEY = "<YOUR_OSS_ACCESS_KEY>"

OSS_SECRET_KEY = "<YOUR_OSS_SECRET_KEY>"

OSS_BUCKETS_HEAD = "<YOUR_OSS_BUCKET>"

OSS_ENDPOINT = "oss-cn-hangzhou.aliyuncs.com"

上传之后，可以用<YOUR_CDN_DOMAIN>端口来访问oss资源





# 音频识别模型

curl -X "POST" "https://<LLM_PROXY_HOST>/api/dashscope/v1/services/audio/asr/transcription" \
 -H 'Content-Type: application/json' \
 -H 'Authorization: Bearer fai-2-***-******' \
 -H 'X-DashScope-Async: enable' \
 -d $'{
 "model": "fun-asr",
 "input": {
 "file_urls": [
 "https://dashscope.oss-cn-beijing.aliyuncs.com/samples/audio/paraformer/hello_world_female2.wav",
 "https://dashscope.oss-cn-beijing.aliyuncs.com/samples/audio/paraformer/hello_world_male2.wav"
 ]
 },
 "parameters": {
 "channel_id": [
 0
 ],
 "speaker_count": 2,
 "special_word_filter": "xxx",
 "diarization_enabled": false
 }
}'



curl "https://<LLM_PROXY_HOST>/api/dashscope/v1/tasks/${task_id}" \
 -H 'Authorization: Bearer fai-2-***-******'