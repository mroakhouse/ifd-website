<script setup>
import { ref, computed, onBeforeUnmount } from 'vue'

// Shows a photo behind a fixed frame. The user drags and zooms it, and "Use photo"
// emits the framed part as a JPEG, already scaled down to outputWidth.
const props = defineProps({
  file: { type: File, required: true },
  aspect: { type: Number, default: 4 / 5 },
})
const emit = defineEmits(['crop', 'cancel'])

const frameWidth = 300
const frameHeight = frameWidth / props.aspect
const outputWidth = 960

const source = URL.createObjectURL(props.file)
const image = new Image()
const loaded = ref(false)
const zoom = ref(1)
// Top-left corner of the photo inside the frame, in frame pixels (always 0 or below).
const position = ref({ x: 0, y: 0 })
let dragStart = null

// The smallest scale at which the photo still covers the whole frame.
const coverScale = computed(() =>
  loaded.value
    ? Math.max(frameWidth / image.naturalWidth, frameHeight / image.naturalHeight)
    : 1,
)
const scale = computed(() => coverScale.value * zoom.value)

// Keep the photo covering the frame, so the result never has empty edges.
function moveTo(x, y) {
  const minX = frameWidth - image.naturalWidth * scale.value
  const minY = frameHeight - image.naturalHeight * scale.value
  position.value = { x: Math.min(0, Math.max(minX, x)), y: Math.min(0, Math.max(minY, y)) }
}

image.onload = () => {
  loaded.value = true
  moveTo(
    (frameWidth - image.naturalWidth * scale.value) / 2,
    (frameHeight - image.naturalHeight * scale.value) / 2,
  )
}
image.src = source

// Zoom around the frame centre instead of the photo's top-left corner.
function setZoom(event) {
  const previousScale = scale.value
  zoom.value = Number(event.target.value)
  const growth = scale.value / previousScale
  const centerX = frameWidth / 2,
    centerY = frameHeight / 2
  moveTo(
    centerX - (centerX - position.value.x) * growth,
    centerY - (centerY - position.value.y) * growth,
  )
}

function startDrag(event) {
  dragStart = { x: event.clientX - position.value.x, y: event.clientY - position.value.y }
  event.currentTarget.setPointerCapture(event.pointerId)
}
function drag(event) {
  if (dragStart) moveTo(event.clientX - dragStart.x, event.clientY - dragStart.y)
}
function endDrag() {
  dragStart = null
}

// Draw the photo onto a canvas the size of the output, exactly as it sits in the frame.
function crop() {
  const enlarge = outputWidth / frameWidth
  const canvas = document.createElement('canvas')
  canvas.width = outputWidth
  canvas.height = Math.round(frameHeight * enlarge)
  canvas
    .getContext('2d')
    .drawImage(
      image,
      position.value.x * enlarge,
      position.value.y * enlarge,
      image.naturalWidth * scale.value * enlarge,
      image.naturalHeight * scale.value * enlarge,
    )
  canvas.toBlob((blob) => emit('crop', blob), 'image/jpeg', 0.85)
}

onBeforeUnmount(() => URL.revokeObjectURL(source))
</script>

<template>
  <div class="cropper">
    <div
      class="crop-frame"
      :style="{ width: frameWidth + 'px', height: frameHeight + 'px' }"
      @pointerdown="startDrag"
      @pointermove="drag"
      @pointerup="endDrag"
      @pointercancel="endDrag"
    >
      <img
        v-if="loaded"
        :src="source"
        alt=""
        :style="{
          width: image.naturalWidth * scale + 'px',
          transform: `translate(${position.x}px, ${position.y}px)`,
        }"
      />
    </div>
    <label class="field"
      >Zoom<input type="range" min="1" max="3" step="0.01" :value="zoom" @input="setZoom"
    /></label>
    <div class="actions">
      <button class="button primary" type="button" :disabled="!loaded" @click="crop">
        Use photo
      </button>
      <button class="button" type="button" @click="emit('cancel')">Cancel</button>
    </div>
  </div>
</template>

<style scoped>
.cropper {
  max-width: 300px;
  margin-block: 20px;
}
.crop-frame {
  position: relative;
  overflow: hidden;
  background: #000;
  outline: 1px solid var(--red);
  cursor: grab;
  touch-action: none;
}
.crop-frame img {
  position: absolute;
  top: 0;
  left: 0;
  max-width: none;
  pointer-events: none;
  user-select: none;
}
</style>
