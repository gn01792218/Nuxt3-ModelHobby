<template>
    <FormModal
        v-model="isOpen"
        size="lg"
        title="編輯頻道"
        :subtitle="base?.name"
        description="頻道頁會公開顯示這裡的所有內容；作品卡片與展示頁的創作者名稱會連到頻道頁。"
        :error="errorMessage"
        :busy="submitting"
        :submit-disabled="loadFailed || !base"
        :dirty="isDirty"
        @submit="submit"
    >
        <template v-if="base">
            <!-- 即時預覽：橫幅＋頭像，跟頻道頁一樣的排法 -->
            <div class="overflow-hidden rounded-lg bg-steel-900 ring-1 ring-steel-300 dark:ring-steel-600" aria-label="頻道預覽">
                <CreatorBanner :banner-url="form.bannerUrl" sizes="(max-width: 768px) 100vw, 768px" :preview-src="pendingImages.banner?.preview" />
                <div class="flex items-end gap-3 px-4 pb-3">
                    <CreatorAvatar class="-mt-8" :creator="{ name: form.name || '?', avatarUrl: form.avatarUrl }" size-class="h-16 w-16 text-2xl" sizes="64px" :preview-src="pendingImages.avatar?.preview" />
                    <p class="min-w-0 pb-1 font-bold text-steel-50">{{ form.name || '頻道名稱' }}</p>
                </div>
            </div>

            <FormSection title="基本資料">
                <MyFormGroup label="頻道名稱" :hint="`${form.name.length}/${CREATOR_NAME_MAX_LENGTH}`" required>
                    <MyInput v-model="form.name" :maxlength="CREATOR_NAME_MAX_LENGTH" />
                </MyFormGroup>
                <MyFormGroup label="網址代稱" required>
                    <MyInput v-model="form.slug" :maxlength="CREATOR_SLUG_MAX_LENGTH" placeholder="例如 mengze" />
                </MyFormGroup>
                <p class="text-xs text-steel-600 dark:text-steel-300 sm:col-span-full">
                    頻道網址：/creator/{{ form.slug || '代稱' }}；只能用小寫英文、數字與 -。<template v-if="form.slug !== base.slug">改代稱後，舊網址會失效，已分享出去的連結要重新分享。</template>
                </p>
            </FormSection>

            <FormSection title="圖片" :columns="1">
                <ImageUploadField
                    :spec="CREATOR_IMAGE_SPECS.avatar"
                    :src="imageSrc('avatar')"
                    empty-text="顯示名稱第一個字"
                    preview-class="h-20 w-20 rounded-full bg-steel-100 dark:bg-steel-800"
                    cover
                    :disabled="submitting"
                    @select="file => setImage('avatar', file)"
                    @remove="removeImage('avatar')"
                />
                <ImageUploadField
                    :spec="CREATOR_IMAGE_SPECS.banner"
                    :src="imageSrc('banner')"
                    empty-text="未設定，使用漸層底色"
                    preview-class="aspect-[16/5] w-full max-w-sm rounded-lg bg-steel-100 dark:bg-steel-800"
                    cover
                    :disabled="submitting"
                    @select="file => setImage('banner', file)"
                    @remove="removeImage('banner')"
                />
            </FormSection>

            <FormSection title="簡介" :columns="1">
                <RichTextEditor v-model="form.bio" :model-id="0" :allow-image="false" />
            </FormSection>

            <FormSection title="社群連結" hint="選填；網址要 https:// 開頭" :columns="2">
                <MyFormGroup v-for="platform in CREATOR_LINK_PLATFORMS" :key="platform.key" :label="platform.label">
                    <MyInput v-model="form.links[platform.key]" type="url" :maxlength="CREATOR_LINK_MAX_LENGTH" :placeholder="platform.hosts ? `https://${platform.hosts[0]}/...` : 'https://...'" />
                </MyFormGroup>
            </FormSection>
        </template>
        <p v-else-if="!loadFailed" class="py-6 text-center text-sm text-steel-600 dark:text-steel-300" role="status">載入中…</p>
    </FormModal>
</template>

<script setup lang="ts">
import useCreatorAPI from '~/composables/api/useCreatorAPI'
import {
    CREATOR_IMAGE_SPECS,
    CREATOR_LINK_MAX_LENGTH,
    CREATOR_LINK_PLATFORMS,
    CREATOR_NAME_MAX_LENGTH,
    CREATOR_SLUG_MAX_LENGTH,
    type Creator,
    type CreatorImageKind,
    type CreatorLinkPlatform,
} from '~/utils/creator'
import { parseCreatorInput } from '~/utils/creatorInput'

// 編輯作者頻道：打開時讀最新資料、編輯複本；選的圖片按儲存才上傳，儲存失敗刪掉剛上傳的圖，換掉的舊圖由 server 在儲存成功後刪除
const props = defineProps<{ slug: string }>()
const emit = defineEmits<{ saved: [creator: Creator] }>()
const isOpen = defineModel<boolean>({ default: false })

const { getCreator, saveCreator, uploadCreatorImage, deleteUnusedCreatorImages } = useCreatorAPI()
const { updateCreator, creatorImageSrc } = useCreators()
const { sendToast } = useMyToast()

const IMAGE_FIELDS: Record<CreatorImageKind, 'avatarUrl' | 'bannerUrl'> = { avatar: 'avatarUrl', banner: 'bannerUrl' }

type CreatorForm = { name: string, slug: string, avatarUrl: string, bannerUrl: string, bio: string, links: Record<CreatorLinkPlatform, string> }
function toForm(creator: Creator): CreatorForm {
    const links = Object.fromEntries(CREATOR_LINK_PLATFORMS.map(platform => [platform.key, creator.links[platform.key] ?? ''])) as Record<CreatorLinkPlatform, string>
    return { name: creator.name, slug: creator.slug, avatarUrl: creator.avatarUrl, bannerUrl: creator.bannerUrl, bio: creator.bio, links }
}

const base = ref<Creator | null>(null)
const form = ref<CreatorForm>({ name: '', slug: '', avatarUrl: '', bannerUrl: '', bio: '', links: {} as Record<CreatorLinkPlatform, string> })
const pendingImages = ref<Partial<Record<CreatorImageKind, { file: File, preview: string }>>>({})
const loadFailed = ref(false)
const errorMessage = ref('')
// 圖片只用「有沒有選新檔」判斷是否修改，不把檔案內容放進快照
const { isDirty, markClean, reset } = useFormDirty(() => ({ form: form.value, pending: Object.keys(pendingImages.value) }))

function clearPending() {
    for (const image of Object.values(pendingImages.value)) if (image) URL.revokeObjectURL(image.preview)
    pendingImages.value = {}
}

watch(isOpen, async (open) => {
    clearPending()
    reset()
    if (!open) return
    errorMessage.value = ''
    loadFailed.value = false
    base.value = null
    const current = await getCreator(props.slug)
    //載入失敗時不能用空白表單當初始值，否則直接儲存會把原本的資料蓋掉
    if (!current) {
        loadFailed.value = true
        errorMessage.value = '頻道資料載入失敗，請關閉後再試一次'
        return
    }
    base.value = current
    form.value = toForm(current)
    markClean()
}, { immediate: true })
onBeforeUnmount(clearPending)

function setImage(kind: CreatorImageKind, file: File) {
    const old = pendingImages.value[kind]
    if (old) URL.revokeObjectURL(old.preview)
    pendingImages.value = { ...pendingImages.value, [kind]: { file, preview: URL.createObjectURL(file) } }
}

// 移除圖片：取消剛選的檔案，並清掉目前的網址
function removeImage(kind: CreatorImageKind) {
    const old = pendingImages.value[kind]
    if (old) URL.revokeObjectURL(old.preview)
    const { [kind]: _, ...rest } = pendingImages.value
    pendingImages.value = rest
    form.value[IMAGE_FIELDS[kind]] = ''
}

// 畫面顯示用：剛選的檔案優先，其次是目前的網址
function imageSrc(kind: CreatorImageKind): string {
    return pendingImages.value[kind]?.preview ?? creatorImageSrc(form.value[IMAGE_FIELDS[kind]])
}

const { submitting, submit } = useSubmitting(async () => {
    if (!base.value) return
    // 先用目前的網址檢查文字欄位，有錯就不上傳圖片
    const checked = parseCreatorInput(form.value)
    errorMessage.value = checked.error ?? ''
    if (checked.error !== undefined) return

    const uploaded: string[] = []
    const payload = { ...checked.data }
    for (const [kind, image] of Object.entries(pendingImages.value) as [CreatorImageKind, { file: File }][]) {
        const url = await uploadCreatorImage(kind, image.file, image.file.name)
        if (!url) {
            await deleteUnusedCreatorImages(uploaded)
            return
        }
        uploaded.push(url)
        payload[IMAGE_FIELDS[kind]] = url
    }
    const saved = await saveCreator(base.value.id, payload)
    if (!saved) {
        await deleteUnusedCreatorImages(uploaded)
        return
    }
    updateCreator(saved)
    emit('saved', saved)
    sendToast({ title: '已儲存頻道', color: 'green', icon: 'i-heroicons-information-circle' })
    isOpen.value = false
})
</script>
