# Bundled MoveNet Lightning TFLite Asset

Bundled model binary:
- File: `mobile/assets/models/movenet_singlepose_lightning.tflite`
- Source: Google MoveNet SinglePose Lightning (`singlepose-lightning-tflite-int8`, Apache-2.0)
- Size: `2,894,840` bytes (`TFL3` flatbuffer header verified)
- Input tensor: `[1, 192, 192, 3]` (`uint8` RGB)
- Output tensor: `[1, 1, 17, 3]` (`float32` normalized `[y, x, score]` for 17 COCO keypoints)
