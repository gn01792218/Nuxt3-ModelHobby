<template>
    <!-- 全螢幕：蓋滿整個視窗（蓋住頁首），3D 畫面撐滿剩下的高度；縮小後回到頁面裡的版面 -->
    <div
        :class="fullscreen ? 'fixed inset-0 z-40 flex flex-col gap-2 bg-steel-950 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-[max(0.5rem,env(safe-area-inset-top))] sm:px-3' : 'space-y-3'"
        :aria-label="fullscreen ? `${kit.title} 工作台（全螢幕）` : undefined"
        :role="fullscreen ? 'region' : undefined"
        @pointerup.capture="enterNativeFullscreenOnce"
    >
        <div class="flex shrink-0 items-center gap-2">
            <!-- 階段切換：隨時可以來回切換，各階段沒有東西可做時會說明原因 -->
            <nav aria-label="組裝階段" class="-mx-1 flex min-w-0 flex-1 gap-1 overflow-x-auto px-1 pb-1">
                <button
                    v-for="(stage, index) in stages"
                    :key="stage"
                    type="button"
                    class="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold ring-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none"
                    :class="activeStage === stage ? 'bg-ochre-400 text-earth-950 ring-ochre-300' : 'bg-white/5 text-steel-100 ring-white/15 hover:bg-white/10'"
                    :aria-current="activeStage === stage ? 'step' : undefined"
                    @click="setStage(stage)"
                >
                    <span class="flex h-5 w-5 items-center justify-center rounded-full text-xs" :class="activeStage === stage ? 'bg-earth-950/15' : 'bg-white/10'">
                        <UIcon v-if="isStageDone(stage)" name="i-heroicons-check-16-solid" class="h-4 w-4" aria-hidden="true" />
                        <template v-else>{{ index + 1 }}</template>
                    </span>
                    {{ KIT_STAGE_LABELS[stage] }}
                </button>
            </nav>
            <p v-if="saveText" class="shrink-0 text-xs max-sm:max-w-[6rem]" :class="saveStatus === 'error' || saveStatus === 'stopped' ? 'text-ochre-300' : 'text-steel-300'" role="status">{{ saveText }}</p>
            <UButton
                class="shrink-0"
                size="sm"
                color="gray"
                variant="solid"
                :icon="fullscreen ? 'i-heroicons-arrows-pointing-in' : 'i-heroicons-arrows-pointing-out'"
                :aria-label="fullscreen ? '縮小，回到頁面' : '全螢幕操作'"
                @click="setFullscreen(!fullscreen)"
            >
                <span class="max-sm:hidden">{{ fullscreen ? '縮小' : '全螢幕' }}</span>
            </UButton>
        </div>

        <div class="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_360px]" :class="fullscreen ? 'min-h-0 flex-1 grid-rows-[minmax(0,1fr)]' : ''">
            <!-- 3D 畫面 -->
            <!-- 全螢幕時撐滿剩下的高度；在頁面裡時，手機組裝時不顯示操作面板、其他階段把面板整個收起時，3D 畫面拉高 -->
            <div
                class="relative min-w-0 overflow-hidden rounded-2xl bg-gradient-to-b from-steel-800 via-steel-900 to-earth-950 ring-1 ring-white/10"
                :class="fullscreen ? 'h-full min-h-0' : ['min-h-[340px] lg:h-[660px]', inCanvasTools || sheetState === 'closed' ? 'h-[72dvh]' : 'h-[56dvh]']"
            >
                <div ref="canvasHost" class="absolute inset-0" @pointerdown="cancelAutoView" :aria-label="sceneLabel" role="img" />
                <p v-if="sceneError" class="absolute inset-0 flex items-center justify-center p-6 text-center text-steel-100">{{ sceneError }}</p>

                <template v-if="!sceneError">
                    <!-- 水貼：選取中的水貼旁邊直接出現旋轉、縮放、撕掉把手，不用到面板調整 -->
                    <DigitalKitDecalHandles
                        v-if="activeStage === 'decal' && selectedDecalData && decalScreen"
                        :screen="decalScreen"
                        :size="selectedDecalData.size"
                        :angle="selectedDecalData.angle"
                        :min="kit.decalSize.min"
                        :max="kit.decalSize.max"
                        :bottom-inset="toolStripHeight ? toolStripHeight + 8 : 0"
                        @update="patch => updateDecal(selectedDecalData!.uid, patch)"
                        @remove="removeDecal(selectedDecalData!.uid)"
                    />
                    <!-- 手機：提示列一行精簡版，工具都在同一列右側；桌機：完整提示，工具疊在右側 -->
                    <div ref="topBar" class="pointer-events-none absolute inset-x-2 top-2 flex items-start gap-1.5 sm:gap-2">
                        <!-- 引導：清楚寫出下一步要做的動作；裝錯或點錯時改成說明原因 -->
                        <div class="min-w-0 flex-1">
                            <div
                                v-if="activeStage === 'build'"
                                class="pointer-events-auto flex items-center gap-1.5 rounded-xl px-2 py-1.5 shadow-lg ring-1 sm:gap-2 sm:px-3 sm:py-2"
                                :class="notice ? 'bg-acent-900/95 text-acent-50 ring-acent-400/60' : 'bg-ochre-400 text-earth-950 ring-ochre-200'"
                                aria-live="polite"
                            >
                                <UIcon :name="notice ? 'i-heroicons-exclamation-triangle' : guideIcon" class="h-4 w-4 shrink-0 sm:h-5 sm:w-5" aria-hidden="true" />
                                <p class="min-w-0 flex-1 text-xs font-bold leading-snug sm:text-sm">
                                    <template v-if="notice">{{ notice }}</template>
                                    <template v-else>
                                        <span class="sm:hidden">{{ guideShortText }}</span>
                                        <span class="max-sm:hidden">{{ guidePrefix }}{{ guideText }}</span>
                                    </template>
                                </p>
                                <button
                                    v-if="!notice && guideAction"
                                    type="button"
                                    class="shrink-0 rounded-full bg-earth-950 px-2.5 py-1 text-xs font-bold text-ochre-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 sm:px-3"
                                    @click="guideAction.run()"
                                >
                                    {{ guideAction.label }}
                                </button>
                            </div>
                            <!-- 其他階段：同樣的引導列，這一階段做過事後帶「下一步」按鈕 -->
                            <div v-else-if="hint" class="pointer-events-auto flex items-center gap-1.5 rounded-xl bg-ochre-400 px-2 py-1.5 text-earth-950 shadow-lg ring-1 ring-ochre-200 sm:gap-2 sm:px-3 sm:py-2" aria-live="polite">
                                <UIcon :name="STAGE_HINT_ICONS[activeStage]" class="h-4 w-4 shrink-0 sm:h-5 sm:w-5" aria-hidden="true" />
                                <p class="min-w-0 flex-1 text-xs font-bold leading-snug sm:text-sm">{{ hint }}</p>
                                <button
                                    v-if="stageAction"
                                    type="button"
                                    class="shrink-0 rounded-full bg-earth-950 px-2.5 py-1 text-xs font-bold text-ochre-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 sm:px-3"
                                    @click="stageAction.run()"
                                >
                                    {{ stageAction.label }}
                                </button>
                            </div>
                        </div>
                        <!-- 板件／模型切換與畫面工具 -->
                        <div class="pointer-events-auto flex shrink-0 items-center gap-1.5 sm:flex-col sm:items-end sm:gap-2">
                            <div v-if="activeStage === 'build'" class="flex rounded-full bg-earth-950/85 p-0.5 ring-1 ring-white/15" role="group" aria-label="畫面">
                                <button
                                    v-for="option in VIEW_OPTIONS"
                                    :key="option.value"
                                    type="button"
                                    class="flex items-center gap-1 rounded-full px-2 py-1 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none sm:px-2.5"
                                    :class="view === option.value ? 'bg-ochre-400 text-earth-950' : 'text-steel-100 hover:bg-white/10'"
                                    :aria-pressed="view === option.value"
                                    :aria-label="`看${option.label}`"
                                    :title="option.label"
                                    @click="setView(option.value)"
                                >
                                    <UIcon :name="option.icon" class="h-4 w-4" aria-hidden="true" /><span class="max-sm:hidden">{{ option.label }}</span>
                                </button>
                            </div>
                            <div class="flex gap-1.5">
                                <UPopover :popper="{ placement: 'bottom-end' }">
                                    <UButton size="sm" color="gray" variant="solid" icon="i-heroicons-hand-raised" aria-label="3D 畫面操作手勢">
                                        <span class="max-sm:hidden">手勢</span>
                                    </UButton>
                                    <template #panel>
                                        <div class="w-72 p-3">
                                            <p class="mb-2 text-sm font-bold text-steel-900 dark:text-steel-50">3D 畫面操作</p>
                                            <DigitalKitGestureGuide />
                                        </div>
                                    </template>
                                </UPopover>
                                <UButton size="sm" color="gray" variant="solid" icon="i-heroicons-question-mark-circle" aria-label="操作教學" @click="showTutorial = true" />
                            </div>
                        </div>
                    </div>

                    <div class="absolute right-2 flex flex-col items-end gap-1.5" :style="{ bottom: `${toolStripHeight ? toolStripHeight + 16 : 8}px` }">
                        <!-- 說明書：想看時才打開，停在目前步驟，可以前後翻 -->
                        <UPopover v-if="activeStage === 'build' && kit.steps.length" :popper="{ placement: 'top-end' }">
                            <UButton
                                size="sm"
                                color="primary"
                                variant="solid"
                                icon="i-heroicons-book-open"
                                :aria-label="currentStep ? `說明書，目前步驟 ${currentStepIndex + 1}/${kit.steps.length}「${currentStep.title}」` : '說明書'"
                            >
                                <span class="max-sm:hidden">說明書</span>
                                <span v-if="currentStep" class="tabular-nums">{{ currentStepIndex + 1 }}/{{ kit.steps.length }}</span>
                            </UButton>
                            <template #panel>
                                <DigitalKitStepGuide
                                    class="w-80 max-w-[calc(100vw-2rem)] p-3"
                                    :kit="kit"
                                    :current-index="currentStepIndex"
                                    :assembled="progress.assembled"
                                    :images="stepImages"
                                    @view="index => viewedStep = index"
                                />
                            </template>
                        </UPopover>
                        <!-- 手機組裝時面板不顯示：進度與零件清單（給點不到湯口或用鍵盤的人）收在這個按鈕 -->
                        <UButton v-if="inCanvasTools" class="lg:hidden" size="sm" color="gray" variant="solid" icon="i-heroicons-list-bullet" :aria-label="activeStage === 'build' ? '零件清單與進度' : '更多選項'" :aria-expanded="toolSheetOpen" @click="openToolSheet" />
                        <UButton size="sm" color="gray" variant="solid" :icon="soundOn ? 'i-heroicons-speaker-wave' : 'i-heroicons-speaker-x-mark'" :aria-label="soundOn ? '關閉音效' : '開啟音效'" @click="soundOn = !soundOn" />
                        <UButton size="sm" color="gray" variant="solid" icon="i-heroicons-viewfinder-circle" aria-label="重設視角" @click="scene.resetView()" />
                    </div>

                    <!-- 邊做邊教：動作第一次出現時，提示泡泡疊在要操作的位置旁邊（要點模型的放在上方，要點工具列的放在工具列上方；桌機沒有工具列時指向右側面板） -->
                    <template v-if="coachTip">
                        <div v-if="coachTip.anchor === 'scene'" class="pointer-events-none absolute inset-x-2 top-16 flex justify-center sm:top-20">
                            <DigitalKitCoachTip :key="coachTip.id" :text="coachTip.text" @dismiss="learnCoach(coachTip.id)" />
                        </div>
                        <div v-else-if="toolStripHeight" class="pointer-events-none absolute inset-x-2 flex justify-center pr-12" :style="{ bottom: `${toolStripHeight + 18}px` }">
                            <DigitalKitCoachTip :key="coachTip.id" :text="coachTip.text" @dismiss="learnCoach(coachTip.id)" />
                        </div>
                        <div v-else class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2">
                            <DigitalKitCoachTip :key="coachTip.id" :text="coachTip.text" pointer="right" @dismiss="learnCoach(coachTip.id)" />
                        </div>
                    </template>

                    <!-- 完成階段：相機觀景窗＋快門，自己轉好角度再拍 -->
                    <DigitalKitViewfinder v-if="activeStage === 'done' && complete" @shoot="takePhoto" />

                    <!-- 零件列：剪下的零件飛進來，按住拖到模型上 -->
                    <DigitalKitPartStrip
                        v-if="activeStage === 'build'"
                        ref="toolStrip"
                        class="absolute inset-x-2 bottom-2"
                        :kit="kit"
                        :parts="stripParts"
                        :thumbs="thumbs"
                        :blockers="blockers"
                        :target-id="next.kind === 'attach' ? next.partId : null"
                        :drag-hint-id="dragHintId"
                        :step-part-ids="stepPartIds"
                        :selected-part="selectedPart"
                        :dragging-id="dragging?.partId ?? null"
                        :empty-text="complete ? '全部零件都裝上了！' : emptyStripGoesToRunner ? '零件還在板件上，先剪下來' : '剪下的零件會出現在這裡'"
                        @select="selectStripPart"
                        @drag-start="startDrag"
                    >
                        <template v-if="emptyStripGoesToRunner" #empty-action>
                            <button type="button" class="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ochre-400 px-3 py-1.5 text-sm font-bold text-earth-950 hover:bg-ochre-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300" @click="setView('runner')">
                                <UIcon name="i-heroicons-scissors" class="h-4 w-4" aria-hidden="true" />
                                去板件剪
                            </button>
                        </template>
                    </DigitalKitPartStrip>
                    <!-- 手機上色、水貼、擺姿勢：色盤、水貼紙與可動部位直接放在 3D 畫面底部，不用開面板 -->
                    <DigitalKitPaintStrip
                        v-else-if="activeStage === 'paint' && progress.assembled.length"
                        ref="toolStrip"
                        class="absolute inset-x-2 bottom-2 lg:hidden"
                        :kit="kit"
                        :progress="progress"
                        :selected-part="selectedPart"
                        :selected-zone="selectedZone"
                        :last-paint="lastPaint"
                        @select="selectPaintTarget"
                        @paint="paintPart"
                        @next="setStage('decal')"
                    />
                    <DigitalKitDecalStrip
                        v-else-if="activeStage === 'decal' && progress.assembled.length"
                        ref="toolStrip"
                        v-model:pending-decal="pendingDecal"
                        class="absolute inset-x-2 bottom-2 lg:hidden"
                        :kit="kit"
                        :count="progress.decals.length"
                        @next="setStage"
                    />
                    <DigitalKitPoseStrip
                        v-else-if="activeStage === 'pose' && hasAssembledJoints"
                        ref="toolStrip"
                        class="absolute inset-x-2 bottom-2 lg:hidden"
                        :kit="kit"
                        :progress="poseProgress"
                        :selected-part="selectedPart"
                        @select="partId => selectedPart = partId"
                        @pose="(partId, angle) => { selectedPart = partId; setPose(partId, angle) }"
                        @next="setStage"
                    />
                </template>
            </div>

            <!-- 操作面板：桌機在右側，手機是可以拉起的抽屜（只剩把手／一般／展開三段）；手機組裝、上色、水貼時工具在 3D 畫面裡，面板預設不顯示，按畫面上的清單按鈕才滑出 -->
            <div :class="[inCanvasTools && !toolSheetOpen ? 'max-lg:hidden' : '', fullscreen ? 'lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain' : '']" class="max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-30 max-lg:rounded-t-2xl max-lg:bg-steel-900 max-lg:shadow-[0_-8px_24px_rgba(0,0,0,0.45)] max-lg:ring-1 max-lg:ring-white/15">
                <button
                    type="button"
                    class="flex w-full touch-none flex-col items-center gap-1 px-4 pb-1 pt-2 lg:hidden"
                    :aria-expanded="sheetExpanded"
                    :aria-label="inCanvasTools ? '收起面板' : sheetState === 'open' ? '收小操作面板' : '打開操作面板'"
                    @pointerdown="sheetPointerDown"
                    @pointerup="sheetPointerUp"
                    @keydown.enter.prevent="toggleSheet"
                    @keydown.space.prevent="toggleSheet"
                >
                    <span class="h-1.5 w-12 rounded-full bg-steel-500" aria-hidden="true" />
                    <span class="flex items-center gap-1 text-xs text-steel-300">
                        <template v-if="inCanvasTools">{{ activeStage === 'build' ? '零件清單' : '更多選項' }}・往下拉或點這裡收起</template>
                        <template v-else>{{ KIT_STAGE_LABELS[activeStage] }}・{{ SHEET_HINTS[sheetState] }}</template>
                        <UIcon :name="sheetExpanded ? 'i-heroicons-chevron-down' : 'i-heroicons-chevron-up'" class="h-4 w-4" aria-hidden="true" />
                    </span>
                </button>
                <div class="max-lg:overflow-y-auto max-lg:overscroll-contain max-lg:px-3 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-lg:transition-[max-height] max-lg:duration-200 motion-reduce:transition-none" :class="SHEET_HEIGHTS[inCanvasTools ? 'open' : sheetState]" :aria-hidden="!inCanvasTools && sheetState === 'closed' ? true : undefined">
                    <PanelCard class="space-y-4 max-lg:bg-transparent max-lg:p-1 max-lg:ring-0">
                        <template v-if="activeStage === 'build'">
                            <p class="text-sm text-steel-300">
                                已剪下 {{ summary.cutParts }}/{{ summary.totalParts }}・已組裝 {{ summary.assembledParts }}/{{ summary.totalParts }}<span v-if="summary.cutParts">・打磨 {{ summary.sandedParts }}/{{ summary.totalParts }}</span>
                            </p>
                            <ProgressBar :value="summary.percent" :max="100" :label="`完成度 ${summary.percent}%`" track-class="bg-white/10" bar-class="bg-ochre-400" />

                            <!-- 說明書的步驟說明在 3D 畫面右下的「說明書」按鈕，不佔面板空間 -->
                            <UButton v-if="complete" block color="primary" icon="i-heroicons-arrow-right" trailing label="組裝完成，去上色" @click="setStage('paint')" />
                            <p class="text-xs text-steel-300">選做：點模型上零件的小凸點可以打磨湯口痕，完成品更乾淨。</p>

                            <div>
                                <button type="button" class="flex w-full items-center justify-between rounded-lg px-1 py-1 text-sm font-bold text-steel-100 hover:bg-white/5" :aria-expanded="partListOpen" @click="partListOpen = !partListOpen">
                                    零件清單（也可以在這裡剪下、裝上）
                                    <UIcon :name="partListOpen ? 'i-heroicons-chevron-up' : 'i-heroicons-chevron-down'" class="h-4 w-4" aria-hidden="true" />
                                </button>
                                <CollapseSection :open="partListOpen">
                                    <DigitalKitPartTray
                                        class="pt-2"
                                        :kit="kit"
                                        :progress="progress"
                                        :step-part-ids="stepPartIds"
                                        :target-id="next.kind === 'done' ? null : next.partId"
                                        @cut-part="cutPart"
                                        @attach="attachPart"
                                        @sand="sandParts"
                                    />
                                </CollapseSection>
                            </div>
                        </template>
                        <DigitalKitPaintPanel
                            v-else-if="activeStage === 'paint'"
                            :kit="kit"
                            :progress="progress"
                            :selected-part="selectedPart"
                            :selected-zone="selectedZone"
                            :last-paint="lastPaint"
                            @select="selectPaintTarget"
                            @paint="paintPart"
                            @paint-all="paintAll"
                            @go-stage="setStage"
                        />
                        <DigitalKitDecalPanel
                            v-else-if="activeStage === 'decal'"
                            v-model:pending-decal="pendingDecal"
                            :kit="kit"
                            :progress="progress"
                            :selected-decal="selectedDecal"
                            @update-decal="updateDecal"
                            @remove-decal="removeDecal"
                            @go-stage="setStage"
                        />
                        <DigitalKitPosePanel
                            v-else-if="activeStage === 'pose'"
                            :kit="kit"
                            :progress="poseProgress"
                            :selected-part="selectedPart"
                            @select="partId => selectedPart = partId"
                            @pose="setPose"
                            @reset-poses="update({ poses: {} })"
                            @go-stage="setStage"
                        />
                        <template v-else>
                        <DigitalKitDonePanel
                            :kit="kit"
                            :progress="progress"
                            :shareable="shareable"
                            :share-token="shareToken"
                            :share-busy="shareBusy"
                            @photo="takePhoto"
                            @sand="sandParts"
                            @share="enabled => emit('share', enabled)"
                            @reset="showReset = true"
                            @go-stage="setStage"
                        />
                        <!-- 組完後的額外內容（收禮者頁面放商店的其他數位套件） -->
                        <slot v-if="complete" name="done" />
                        </template>
                    </PanelCard>
                </div>
            </div>
        </div>
        <!-- 手機版抽屜收起時的高度，讓頁面最下方的內容不會被蓋住（工具在 3D 畫面裡的階段沒有抽屜） -->
        <div v-if="!inCanvasTools" class="shrink-0 lg:hidden" :class="sheetState === 'closed' ? 'h-14' : 'h-[34dvh]'" aria-hidden="true" />

        <!-- 拖曳中的零件：跟著手指／游標，靠近安裝位置時提示放開就會裝上；沒裝上時飛回原位 -->
        <Teleport to="body">
            <div
                v-if="dragging"
                class="pointer-events-none fixed z-50 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
                :class="dragging.returning ? 'transition-all duration-200 ease-out motion-reduce:transition-none' : ''"
                :style="{ left: `${dragging.x}px`, top: `${dragging.y}px`, opacity: dragging.returning ? 0.4 : 1 }"
                aria-hidden="true"
            >
                <div class="rounded-2xl p-1 ring-2" :class="dragging.hot ? 'bg-olive-500/40 ring-olive-300' : 'bg-earth-950/70 ring-ochre-300'">
                    <img v-if="thumbs[dragging.partId]" :src="thumbs[dragging.partId]" alt="" class="h-20 w-20 object-contain">
                </div>
                <span v-if="!dragging.returning" class="mt-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold" :class="dragging.hot ? 'bg-olive-300 text-earth-950' : 'bg-earth-950/90 text-steel-50'">
                    {{ dragging.hot ? '放開就裝上！' : blockers[dragging.partId] ? '這個零件現在裝不上' : '拖到發光的位置' }}
                </span>
            </div>
        </Teleport>

        <DigitalKitTutorialModal v-model="showTutorial" />
        <DigitalKitPhotoModal v-model="showPhoto" :url="photo?.url ?? null" :title="kit.title" :touch="photo?.touch ?? false" :can-share="photo?.canShare ?? false" @save="savePhoto" @share="sharePhoto">
            <!-- 拍照預覽的額外內容（收禮者頁面放商店的其他數位套件） -->
            <template v-if="$slots.photo" #default><slot name="photo" /></template>
        </DigitalKitPhotoModal>
        <ConfirmModal
            v-model="showLeave"
            title="離開工作台？"
            :description="shareable ? '進度會自動儲存，之後回到這份禮物可以繼續做。' : '試玩的進度不會儲存。'"
            confirm-label="離開"
            @confirm="answerLeave(true)"
        />
        <ConfirmModal v-model="showReset" title="重組這盒套件？" description="會清掉剪好的零件、組裝、上色、水貼與姿勢，從板件重新開始；公開展示頁也會一併關閉。" confirm-label="重新開始" danger @confirm="resetProgress" />
    </div>
</template>

<script setup lang="ts">
import type { KitDecalScreen, KitStepImages } from '~/composables/useKitScene'
import { KIT_LAST_FINISH } from '~/composables/useKitPaintPicker'
import type { DigitalKit, KitFinish, KitPaint, KitPlacedDecal, KitProgress, KitStage, KitVec3 } from '~/types/digitalKit'
import {
    KIT_DECALS_MAX, KIT_STAGE_LABELS, applyKitPaint, cloneKitProgress, createInitialKitProgress, createKitDecalUid, describeKitNextAction, gateKey, getCurrentKitStep,
    getKitAttachBlocker, getKitCoachTipId, getKitJointParts, getKitNextAction, getKitNextStage, getKitPartStatus, getKitStages, isKitComplete, isPartFree, KIT_COACH_TIPS, summarizeKitProgress,
} from '~/utils/digitalKit'
import type { KitCoachTipId } from '~/utils/digitalKit'

// 數位套件工作台：剪下與組裝（同一個畫面切換板件／模型，零件列拖曳安裝）→ 上色 → 水貼 → 擺姿勢 → 完成；進度用 v-model 交給呼叫端儲存
// 收禮者頁面會自動存到伺服器，站長試玩只留在畫面上；一打開就是全螢幕，可以縮回頁面裡
const props = withDefaults(defineProps<{
    kit: DigitalKit
    saveStatus?: 'idle' | 'saving' | 'saved' | 'error' | 'stopped'
    stoppedText?: string // 停止自動存檔的原因
    shareable?: boolean // 收禮者才能開公開展示頁，站長試玩不行
    shareToken?: string | null
    shareBusy?: boolean
}>(), { saveStatus: 'idle', stoppedText: '', shareable: false, shareToken: null, shareBusy: false })
const emit = defineEmits<{ share: [enabled: boolean] }>()
const progress = defineModel<KitProgress>({ required: true })

const COACH_KEY = 'kit-coach-v1'
const NOTICE_MS = 3800
const VIEW_OPTIONS = [
    { value: 'runner', label: '板件', icon: 'i-heroicons-scissors' },
    { value: 'model', label: '模型', icon: 'i-heroicons-cube' },
] as const

const { sendToast } = useMyToast()
const soundOn = ref(true)
const sound = useKitSound(soundOn)
const selectedPart = ref<string | null>(null)
const selectedZone = ref<string | null>(null)
const selectedDecal = ref<string | null>(null)
const pendingDecal = ref<string | null>(null)
// 上一次選的質感，畫面色盤與完整面板共用
provide(KIT_LAST_FINISH, ref<KitFinish>('matte'))
const showTutorial = ref(false)
const showReset = ref(false)
const partListOpen = ref(false)
// 手機抽屜：closed 只剩把手、peek 一般高度、open 展開；換階段時回到一般高度
type SheetState = 'closed' | 'peek' | 'open'
// 完成階段的拍照模式預設收起，讓 3D 畫面拉高、快門不被面板蓋住
const sheetState = ref<SheetState>(getKitStages(props.kit).includes(progress.value.stage) && progress.value.stage !== 'done' ? 'peek' : 'closed')
const SHEET_HEIGHTS: Record<SheetState, string> = {
    closed: 'max-lg:max-h-0 max-lg:pb-0 max-lg:invisible',
    peek: 'max-lg:max-h-[30dvh]',
    open: 'max-lg:max-h-[72dvh]',
}
const SHEET_HINTS: Record<SheetState, string> = { closed: '往上拉打開面板', peek: '往上拉看更多・往下拉收起', open: '往下拉收小' }
const toolSheetOpen = ref(false) // 手機組裝、上色、水貼時滑出的完整面板
// 3D 畫面底部工具列（零件列、色盤、水貼列）的實際高度：右下工具按鈕與水貼把手要讓出這段（沒顯示或桌機隱藏時是 0）
const toolStrip = ref<{ $el: HTMLElement } | null>(null)
const toolStripHeight = ref(0)
let toolStripObserver: ResizeObserver | null = null
watch(() => toolStrip.value?.$el, (element) => {
    toolStripObserver?.disconnect()
    toolStripHeight.value = element?.offsetHeight ?? 0
    if (!element) return
    toolStripObserver ??= new ResizeObserver((entries) => {
        toolStripHeight.value = (entries[0]?.target as HTMLElement | undefined)?.offsetHeight ?? 0
    })
    toolStripObserver.observe(element)
}, { flush: 'post' })
onBeforeUnmount(() => toolStripObserver?.disconnect())

// ---------- 全螢幕 ----------
// 一打開就蓋滿整個視窗（所有裝置都能用），頁面不捲動；支援的瀏覽器（電腦、Android）在第一次點畫面時再進入瀏覽器全螢幕，連網址列都藏起來
// （瀏覽器全螢幕一定要由點擊觸發，不能一打開就進入）；使用者自己退出瀏覽器全螢幕後不再自動進入，按「縮小」兩者都離開
// 手機與平板（小於 lg 的版面）每次打開都是全螢幕；電腦按過「縮小」就記在瀏覽器，下次打開維持頁面版面
const FULLSCREEN_KEY = 'kit-fullscreen'
const isCompactScreen = () => window.matchMedia('(max-width: 1023px)').matches
function readFullscreenPreference() {
    if (isCompactScreen()) return true
    try {
        return localStorage.getItem(FULLSCREEN_KEY) !== '0'
    } catch {
        return true
    }
}
const fullscreen = ref(readFullscreenPreference())
let nativeTried = false
let enteredNative = false
function setPageScrollLock(locked: boolean) {
    document.documentElement.style.overflow = locked ? 'hidden' : ''
}
function enterNativeFullscreen() {
    nativeTried = true
    if (!document.fullscreenEnabled || document.fullscreenElement) return
    document.documentElement.requestFullscreen({ navigationUI: 'hide' })
        .then(() => {
            enteredNative = true
            //第一次點的就是「縮小」時，進入完成前已經縮小了，直接退出
            if (!fullscreen.value) exitNativeFullscreen()
        })
        .catch(() => { /* 瀏覽器拒絕時維持網頁內蓋滿 */ })
}
function enterNativeFullscreenOnce() {
    if (fullscreen.value && !nativeTried) enterNativeFullscreen()
}
function exitNativeFullscreen() {
    if (enteredNative && document.fullscreenElement) document.exitFullscreen().catch(() => {})
    enteredNative = false
}
function setFullscreen(value: boolean) {
    fullscreen.value = value
    if (value) enterNativeFullscreen()
    else exitNativeFullscreen()
    //手機與平板的縮小只算這一次，不影響下次打開
    if (isCompactScreen()) return
    try {
        localStorage.setItem(FULLSCREEN_KEY, value ? '1' : '0')
    } catch {
        //不能存就只記在這次
    }
}

// 全螢幕時按上一頁（或手機返回手勢）先確認，避免以為是關掉面板卻離開了工作台；頁面版面有返回連結，不用確認
const showLeave = ref(false)
let leaveAnswer: ((leave: boolean) => void) | null = null
onBeforeRouteLeave(() => {
    if (!fullscreen.value) return true
    leaveAnswer?.(false)
    showLeave.value = true
    return new Promise<boolean>((resolve) => { leaveAnswer = resolve })
})
function answerLeave(leave: boolean) {
    const answer = leaveAnswer
    leaveAnswer = null
    showLeave.value = false
    answer?.(leave)
}
watch(showLeave, (open) => {
    if (!open) answerLeave(false)
})
watch(fullscreen, setPageScrollLock)
onMounted(() => setPageScrollLock(fullscreen.value))
onBeforeUnmount(() => {
    setPageScrollLock(false)
    exitNativeFullscreen()
})

// 3D 畫面上下疊著引導列與零件列（色盤、水貼列），取景時扣掉，板件與模型不會被蓋住
const topBar = ref<HTMLElement | null>(null)
const topBarHeight = ref(0)
let topBarObserver: ResizeObserver | null = null
watch(topBar, (element) => {
    topBarObserver?.disconnect()
    topBarHeight.value = element?.offsetHeight ?? 0
    if (!element) return
    topBarObserver ??= new ResizeObserver((entries) => {
        topBarHeight.value = (entries[0]?.target as HTMLElement | undefined)?.offsetHeight ?? 0
    })
    topBarObserver.observe(element)
}, { flush: 'post' })
onBeforeUnmount(() => topBarObserver?.disconnect())

const stages = computed(() => getKitStages(props.kit))
// 沒有可動關節的套件不會有擺姿勢階段
const activeStage = computed<KitStage>(() => stages.value.includes(progress.value.stage) ? progress.value.stage : 'done')
// 手機上工具直接放在 3D 畫面底部的階段（沒組裝好的零件時上色、水貼沒東西可做，改顯示面板說明）
// 手機上工具直接放在 3D 畫面底部的階段（組裝、上色、水貼、擺姿勢），面板收在清單按鈕
const inCanvasTools = computed(() => activeStage.value === 'build'
    || (['paint', 'decal'].includes(activeStage.value) && progress.value.assembled.length > 0)
    || (activeStage.value === 'pose' && hasAssembledJoints.value))
const summary = computed(() => summarizeKitProgress(props.kit, progress.value))
const complete = computed(() => isKitComplete(props.kit, progress.value.assembled))
const currentStepIndex = computed(() => getCurrentKitStep(props.kit, progress.value.assembled))
const currentStep = computed(() => props.kit.steps[currentStepIndex.value] ?? null)
const stepPartIds = computed(() => currentStep.value?.partIds ?? [])
const next = computed(() => getKitNextAction(props.kit, progress.value))
const blockers = computed(() => Object.fromEntries(props.kit.parts.map(part => [part.id, getKitAttachBlocker(props.kit, progress.value, part.id)])) as Record<string, string | null>)
const findPart = (partId: string) => props.kit.parts.find(part => part.id === partId)

//還有零件在板件上就先看板件，否則看模型
const view = ref<'runner' | 'model'>(progress.value.stage === 'build' && next.value.kind === 'cut' ? 'runner' : 'model')

function update(patch: Partial<KitProgress>) {
    progress.value = { ...progress.value, ...patch }
}

function setStage(stage: KitStage) {
    if (stage === activeStage.value) return
    selectedPart.value = null
    selectedZone.value = null
    selectedDecal.value = null
    pendingDecal.value = null
    toolSheetOpen.value = false
    clearTimeout(photoTimer)
    sheetState.value = stage === 'done' ? 'closed' : 'peek'
    update({ stage })
}

function isStageDone(stage: KitStage) {
    if (stage === 'build') return complete.value
    if (stage === 'paint') return Object.keys(progress.value.paints).length > 0
    if (stage === 'decal') return progress.value.decals.length > 0
    if (stage === 'pose') return Object.keys(progress.value.poses).length > 0
    return false
}

// ---------- 邊做邊教 ----------
// 做過的動作記在瀏覽器（每個提示只教一次，換一盒也不再出現）；完整的操作教學在畫面上的「？」按鈕
const coachLearned = ref<string[]>([])
onMounted(() => {
    try {
        const saved = JSON.parse(localStorage.getItem(COACH_KEY) ?? '[]')
        if (Array.isArray(saved)) coachLearned.value = saved.filter((id): id is string => typeof id === 'string')
    } catch {
        //無痕模式等不能用 localStorage 時每次都教
    }
})
function learnCoach(...ids: KitCoachTipId[]) {
    const added = ids.filter(id => !coachLearned.value.includes(id))
    if (!added.length) return
    coachLearned.value = [...coachLearned.value, ...added]
    try {
        localStorage.setItem(COACH_KEY, JSON.stringify(coachLearned.value))
    } catch {
        //不能存就只記在這次
    }
}
const coachTip = computed(() => {
    //拖曳中、錯誤說明中、手機面板打開時不疊提示
    if (dragging.value || notice.value || toolSheetOpen.value || sceneError.value) return null
    const id = getKitCoachTipId({
        stage: activeStage.value,
        view: view.value,
        next: next.value,
        progress: progress.value,
        selectedPart: selectedPart.value,
        pendingDecal: pendingDecal.value,
        hasJoints: hasAssembledJoints.value,
        learned: coachLearned.value,
    })
    return id ? { id, ...KIT_COACH_TIPS[id] } : null
})
watch(pendingDecal, (decalId) => {
    if (decalId) learnCoach('decal-pick')
})

// ---------- 引導 ----------
const notice = ref('')
let noticeTimer: ReturnType<typeof setTimeout> | undefined
function showNotice(text: string) {
    notice.value = text
    clearTimeout(noticeTimer)
    noticeTimer = setTimeout(() => { notice.value = '' }, NOTICE_MS)
}
onBeforeUnmount(() => clearTimeout(noticeTimer))

const guideText = computed(() => describeKitNextAction(props.kit, next.value))
const guideShortText = computed(() => describeKitNextAction(props.kit, next.value, true))
//桌機提示前面加上說明書目前步驟
const guidePrefix = computed(() => currentStep.value && next.value.kind !== 'done' ?`步驟 ${currentStepIndex.value + 1}/${props.kit.steps.length}「${currentStep.value.title}」：` : '')
const guideIcon = computed(() => ({ cut: 'i-heroicons-scissors', attach: 'i-heroicons-cursor-arrow-ripple', done: 'i-heroicons-sparkles' })[next.value.kind])
// 在模型畫面、零件列是空的、下一步要剪：零件列直接帶使用者去板件，不用找上方的切換鈕
const emptyStripGoesToRunner = computed(() => view.value === 'model' && next.value.kind === 'cut' && !stripParts.value.length)
// 下一步要做的事不在目前畫面時，提示列帶一顆按鈕直接切過去（手機也顯示，板件／模型切換鈕不夠明顯）
const guideAction = computed(() => {
    if (next.value.kind === 'done') return { label: '去上色', run: () => setStage('paint') }
    if (next.value.kind === 'cut' && view.value === 'model') return { label: '去板件剪', run: () => setView('runner') }
    if (next.value.kind === 'attach' && view.value === 'runner') return { label: '去裝上', run: () => setView('model') }
    return null
})
// 前兩次組裝：零件列要裝的零件疊上「往上拖」動畫，教使用者可以拖上去（拖曳中不顯示）
const dragHintId = computed(() => next.value.kind === 'attach' && progress.value.assembled.length < 2 && !dragging.value ? next.value.partId : null)

// 點到板件上的零件本體時，把它的湯口閃給使用者看
const focusOverride = ref<string | null>(null)
const focusPart = computed(() => {
    const override = focusOverride.value ? findPart(focusOverride.value) : null
    if (override && getKitPartStatus(override, progress.value) === 'runner') return override.id
    return next.value.kind === 'cut' ? next.value.partId : null
})
function pickRunnerPart(partId: string) {
    const part = findPart(partId)
    if (!part) return
    focusOverride.value = partId
    showNotice(`要剪斷 ${part.code} 旁邊閃爍的細條（湯口）才能取下`)
}

// ---------- 剪湯口 ----------
function cutGates(keys: string[]) {
    const before = new Set(progress.value.cutGates)
    const added = keys.filter(key => !before.has(key))
    if (!added.length) return
    const cutGates = [...progress.value.cutGates, ...added]
    cancelAutoView()
    sound.snip()
    const freed = props.kit.parts.filter(part => !isPartFree(part, before) && isPartFree(part, cutGates))
    update({ cutGates })
    learnCoach('cut')
    if (!freed.length) return
    setTimeout(sound.pop, 140)
    autoSwitchView(freed.map(part => part.id))
    notice.value = ''
    if (cutGates.length === props.kit.parts.reduce((sum, part) => sum + part.gates.length, 0)) {
        sendToast({ id: 'kit-all-cut', title: '零件全部剪下來了！把零件列的零件拖到模型上', color: 'green', icon: 'i-heroicons-sparkles' })
    }
}
// 鍵盤或湯口太小點不到時：一次剪斷這個零件的所有湯口
function cutPart(partId: string) {
    const part = findPart(partId)
    if (part) cutGates(part.gates.map((_, index) => gateKey(part.id, index)))
}

// ---------- 打磨（選做）：已剪下的零件才能打磨，打磨後完成品上不會留下湯口痕 ----------
function sandParts(partIds: string[]) {
    const sanded = new Set(progress.value.sanded)
    const added = props.kit.parts
        .filter(part => partIds.includes(part.id) && !sanded.has(part.id) && isPartFree(part, progress.value.cutGates))
        .map(part => part.id)
    if (!added.length) return
    sound.sand()
    update({ sanded: [...progress.value.sanded, ...added] })
}

// ---------- 板件／模型畫面 ----------
// 下一步換到另一個畫面做時自動切過去（等零件飛進零件列、裝上的動畫播完），使用者不用自己找切換鈕：
// 剛剪下的零件就是下一個要裝的 → 切到模型；裝好後下一步要剪、零件列也空了 → 切回板件
const AUTO_VIEW_MS = 800
let autoViewTimer: ReturnType<typeof setTimeout> | undefined
function autoSwitchView(freedIds?: string[]) {
    clearTimeout(autoViewTimer)
    autoViewTimer = setTimeout(() => {
        if (activeStage.value !== 'build' || dragging.value) return
        const action = next.value
        if (freedIds) {
            if (action.kind === 'attach' && freedIds.includes(action.partId)) view.value = 'model'
        }
        else if (action.kind === 'cut' && !stripParts.value.length) view.value = 'runner'
    }, AUTO_VIEW_MS)
}
// 使用者還在操作（點、拖、自己切換畫面）就取消這次自動切換，不在點到一半時換掉畫面
function cancelAutoView() {
    clearTimeout(autoViewTimer)
}
function setView(value: 'runner' | 'model') {
    cancelAutoView()
    view.value = value
}
onBeforeUnmount(cancelAutoView)

// ---------- 組裝 ----------
// 零件列：已剪下、還沒裝上；下一步要裝的排第一，說明書這一步的零件排前面
const stripParts = computed(() => {
    const target = next.value.kind === 'attach' ? next.value.partId : null
    const rank = (partId: string) => partId === target ? 0 : stepPartIds.value.includes(partId) ? 1 : 2
    return props.kit.parts
        .filter(part => getKitPartStatus(part, progress.value) === 'free')
        .sort((a, b) => rank(a.id) - rank(b.id))
})

function selectStripPart(partId: string) {
    cancelAutoView()
    if (selectedPart.value === partId) {
        selectedPart.value = null
        return
    }
    selectedPart.value = partId
    view.value = 'model'
    const blocker = blockers.value[partId]
    if (blocker) showNotice(blocker)
}

function attachPart(partId: string) {
    const blocker = getKitAttachBlocker(props.kit, progress.value, partId)
    if (blocker) {
        showNotice(blocker)
        return
    }
    const assembled = [...progress.value.assembled, partId]
    selectedPart.value = null
    //從清單裝上後收回清單、切到模型，讓使用者看到裝好的樣子
    toolSheetOpen.value = false
    view.value = 'model'
    notice.value = ''
    sound.click()
    update({ assembled })
    learnCoach('attach')
    autoSwitchView()
    if (isKitComplete(props.kit, assembled)) sendToast({ id: 'kit-assembled', title: '組裝完成！接下來可以上色、貼水貼', color: 'green', icon: 'i-heroicons-sparkles' })
}

// 拖曳安裝：從零件列拖出來後跟著指標移動，放開時在安裝位置附近就裝上，否則飛回零件列並說明原因
const dragging = ref<{ partId: string, pointerId: number, x: number, y: number, origin: { x: number, y: number }, hot: boolean, returning: boolean } | null>(null)
let returnTimer: ReturnType<typeof setTimeout> | undefined

function startDrag(payload: { partId: string, pointerId: number, clientX: number, clientY: number, rect: DOMRect }) {
    clearTimeout(returnTimer)
    dragging.value = {
        partId: payload.partId,
        pointerId: payload.pointerId,
        x: payload.clientX,
        y: payload.clientY,
        origin: { x: payload.rect.left + payload.rect.width / 2, y: payload.rect.top + payload.rect.height / 2 },
        hot: false,
        returning: false,
    }
    selectedPart.value = payload.partId
    view.value = 'model'
    window.addEventListener('pointermove', moveDrag)
    window.addEventListener('pointerup', endDrag)
    window.addEventListener('pointercancel', endDrag)
}

function moveDrag(event: PointerEvent) {
    const drag = dragging.value
    if (!drag || drag.returning || event.pointerId !== drag.pointerId) return
    drag.x = event.clientX
    drag.y = event.clientY
    drag.hot = !blockers.value[drag.partId] && scene.isNearGhost(event.clientX, event.clientY)
    scene.setGhostHot(drag.hot)
}

function stopDragListeners() {
    window.removeEventListener('pointermove', moveDrag)
    window.removeEventListener('pointerup', endDrag)
    window.removeEventListener('pointercancel', endDrag)
}

function endDrag(event: PointerEvent) {
    const drag = dragging.value
    if (!drag || event.pointerId !== drag.pointerId) return
    stopDragListeners()
    scene.setGhostHot(false)
    if (event.type === 'pointerup' && drag.hot) {
        dragging.value = null
        attachPart(drag.partId)
        return
    }
    if (event.type === 'pointerup') showNotice(blockers.value[drag.partId] ?? '要放到模型上發光的位置才會裝上，再試一次')
    drag.returning = true
    drag.x = drag.origin.x
    drag.y = drag.origin.y
    returnTimer = setTimeout(() => { dragging.value = null }, 220)
}
onBeforeUnmount(() => {
    stopDragListeners()
    clearTimeout(returnTimer)
})

// 安裝位置：拖曳中的零件 → 選取的零件 → 引導下一步要裝的零件
const ghostPart = computed(() => {
    if (activeStage.value !== 'build') return null
    return dragging.value?.partId ?? selectedPart.value ?? (next.value.kind === 'attach' ? next.value.partId : null)
})

// ---------- 上色 ----------
function selectPaintTarget(partId: string | null, zoneId: string | null) {
    if (partId) learnCoach('paint-select')
    selectedPart.value = partId
    selectedZone.value = partId && findPart(partId)?.zones?.some(zone => zone.id === zoneId) ? zoneId : null
}
// 上一次塗的顏色＋質感，給色盤的「套用上一個」按鈕連續塗好幾個零件用
const lastPaint = ref<KitPaint | null>(null)
function paintPart(partId: string, zoneId: string | null, paint: KitPaint | null) {
    if (paint) {
        lastPaint.value = paint
        learnCoach('paint-select', 'paint-color')
    }
    update({ paints: applyKitPaint(progress.value.paints, partId, zoneId, paint) })
}
function paintAll(paint: KitPaint) {
    lastPaint.value = paint
    learnCoach('paint-select', 'paint-color')
    let paints = progress.value.paints
    for (const partId of progress.value.assembled) paints = applyKitPaint(paints, partId, null, paint)
    update({ paints })
}

// ---------- 水貼 ----------
function placeDecal(hit: { partId: string, piece: number, position: KitVec3, normal: KitVec3 }) {
    if (!pendingDecal.value) {
        selectedDecal.value = null
        return
    }
    if (progress.value.decals.length >= KIT_DECALS_MAX) {
        sendToast({ id: 'kit-decal-max', title: `水貼最多貼 ${KIT_DECALS_MAX} 張`, color: 'ochre', icon: 'i-heroicons-exclamation-triangle' })
        return
    }
    const decal: KitPlacedDecal = {
        uid: createKitDecalUid(progress.value.decals),
        decalId: pendingDecal.value,
        ...hit,
        size: props.kit.decalSize.default,
        angle: 0,
    }
    update({ decals: [...progress.value.decals, decal] })
    learnCoach('decal-pick', 'decal-place')
    selectedDecal.value = decal.uid
    pendingDecal.value = null
}
function updateDecal(uid: string, patch: Partial<Pick<KitPlacedDecal, 'size' | 'angle'>>) {
    update({ decals: progress.value.decals.map(decal => decal.uid === uid ? { ...decal, ...patch } : decal) })
}
// 拖動選取中的水貼：換到模型表面的新位置（可以拖到別的零件上），大小與角度不變
function moveDecal(uid: string, hit: { partId: string, piece: number, position: KitVec3, normal: KitVec3 }) {
    update({ decals: progress.value.decals.map(decal => decal.uid === uid ? { ...decal, ...hit } : decal) })
}
const selectedDecalData = computed(() => progress.value.decals.find(decal => decal.uid === selectedDecal.value) ?? null)
function removeDecal(uid: string) {
    update({ decals: progress.value.decals.filter(decal => decal.uid !== uid) })
    if (selectedDecal.value === uid) selectedDecal.value = null
}

// ---------- 擺姿勢 ----------
// 在 3D 畫面拖動中的關節角度（還沒存進進度），擺姿勢面板與可動部位列顯示用
const poseDrag = ref<{ partId: string, angle: number } | null>(null)
const poseProgress = computed<KitProgress>(() => {
    const drag = poseDrag.value
    return drag ? { ...progress.value, poses: { ...progress.value.poses, [drag.partId]: drag.angle } } : progress.value
})
function setPose(partId: string, angle: number) {
    const poses = { ...progress.value.poses }
    if (angle) poses[partId] = angle
    else delete poses[partId]
    update({ poses })
    learnCoach('pose')
}

// ---------- 3D 畫面 ----------
const canvasHost = ref<HTMLElement | null>(null)
const scene = useKitScene(canvasHost, () => props.kit, {
    onGateCut: key => cutGates([key]),
    onRunnerPartPick: pickRunnerPart,
    onGhostPick: attachPart,
    onPartPick: (partId, zone) => {
        if (activeStage.value === 'paint') selectPaintTarget(partId, zone)
        else selectedPart.value = partId
    },
    onSurfacePick: placeDecal,
    onNubPick: partId => sandParts([partId]),
    onDecalPick: (uid) => {
        selectedDecal.value = uid
        if (uid) pendingDecal.value = null
    },
    onDecalMove: moveDecal,
    onRender: updateDecalScreen,
    // 在 3D 畫面拖動關節：拖動中只更新面板顯示的角度，放開才存進進度
    onPoseDrag: (partId, angle) => {
        if (angle === null) {
            poseDrag.value = null
            return
        }
        selectedPart.value = partId
        poseDrag.value = { partId, angle }
    },
    onPoseChange: (partId, angle) => {
        poseDrag.value = null
        selectedPart.value = partId
        setPose(partId, angle)
    },
})
const sceneError = scene.error

// 選取中水貼的把手位置：3D 畫面重畫時（鏡頭轉動、水貼移動）才重算，位置沒變就不更新
const decalScreen = ref<KitDecalScreen | null>(null)
function updateDecalScreen() {
    const uid = activeStage.value === 'decal' ? selectedDecal.value : null
    const next = uid ? scene.getDecalScreen(uid) : null
    const current = decalScreen.value
    if (!next || !current) {
        if (next !== current) decalScreen.value = next
        return
    }
    const changed = Math.abs(next.x - current.x) > 0.5 || Math.abs(next.y - current.y) > 0.5
        || Math.abs(next.radius - current.radius) > 0.5 || Math.abs(next.upAngle - current.upAngle) > 0.5
    if (changed) decalScreen.value = next
}
watch([selectedDecal, activeStage], updateDecalScreen)

// 零件縮圖與說明書插圖：3D 畫面建好後才畫得出來；縮圖在閒置時分批畫，零件列看得到的先畫
const thumbs = ref<Record<string, string>>({})
let cancelThumbs = () => {}
watch(scene.ready, (ready) => {
    cancelThumbs()
    if (!ready) return
    const order = [...new Set([...stripParts.value, ...props.kit.parts].map(part => part.id))]
    cancelThumbs = scene.drawPartThumbnails(order, (batch) => {
        thumbs.value = { ...thumbs.value, ...batch }
    })
}, { immediate: true })
onBeforeUnmount(() => cancelThumbs())
// 說明書翻到哪一步才畫那一步的對照圖（畫好的留著，翻回來不用重畫）
const stepImages = ref<Record<number, KitStepImages>>({})
const viewedStep = ref(-1)
watch([scene.ready, viewedStep], ([ready, index]) => {
    if (!ready || index < 0 || stepImages.value[index]) return
    const images = scene.renderStepImages(index)
    if (images) stepImages.value = { ...stepImages.value, [index]: images }
}, { immediate: true })

watch([scene.ready, topBarHeight, toolStripHeight], ([ready, top, bottom]) => {
    if (ready) scene.setInsets(top ? top + 8 : 0, bottom ? bottom + 8 : 0)
}, { immediate: true })

// 完成圖：同步把 data URL 轉成檔案（中間不等網路，系統分享才不會因為點擊授權過期被瀏覽器擋下）
function captureFile() {
    const url = scene.capture()
    if (!url) return null
    const bytes = Uint8Array.from(atob(url.split(',')[1] ?? ''), char => char.charCodeAt(0))
    return new File([bytes], `${props.kit.title}.png`, { type: 'image/png' })
}
const canShareFile = (file: File) => !!navigator.canShare?.({ files: [file] })

// 拍照：按下快門後先顯示照片預覽，滿意再儲存或分享（儲存、分享用的是同一張，不會重拍）；關閉預覽時釋放圖片網址
const photo = ref<{ file: File, url: string, touch: boolean, canShare: boolean } | null>(null)
const showPhoto = ref(false)
function releasePhoto() {
    if (photo.value) URL.revokeObjectURL(photo.value.url)
    photo.value = null
}
watch(showPhoto, (open) => {
    if (!open) releasePhoto()
})
// 按快門後等閃光播完才跳預覽；這段時間換階段或離開頁面就不跳
let photoTimer: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => {
    clearTimeout(photoTimer)
    releasePhoto()
})

function takePhoto() {
    const file = captureFile()
    if (!file) return
    sound.shutter()
    releasePhoto()
    photo.value = {
        file,
        url: URL.createObjectURL(file),
        // 觸控裝置（iOS 的下載只會存到「檔案」）改教長按圖片存到相簿
        touch: window.matchMedia('(pointer: coarse)').matches,
        canShare: canShareFile(file),
    }
    clearTimeout(photoTimer)
    photoTimer = setTimeout(() => { showPhoto.value = true }, 300)
}

// 電腦直接下載這張照片：另外建一個網址、等瀏覽器讀完再釋放，按完馬上重拍或關掉預覽也不會下載失敗
function savePhoto() {
    if (!photo.value) return
    const url = URL.createObjectURL(photo.value.file)
    const link = document.createElement('a')
    link.href = url
    link.download = photo.value.file.name
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

// 叫出系統分享（手機選「儲存影像」也能存到相簿）
async function sharePhoto() {
    if (!photo.value) return
    try {
        await navigator.share({ files: [photo.value.file], title: props.kit.title })
    } catch (error) {
        //使用者自己取消分享不用處理
        if (!(error instanceof DOMException && error.name === 'AbortError')) {
            sendToast({ id: 'kit-photo-share', title: '分享失敗，請改用長按圖片或下載儲存', color: 'ochre', icon: 'i-heroicons-exclamation-triangle' })
        }
    }
}

function resetProgress() {
    progress.value = createInitialKitProgress()
    selectedPart.value = null
    selectedZone.value = null
    selectedDecal.value = null
    pendingDecal.value = null
    view.value = 'runner'
    showReset.value = false
}

// 3D 畫面跟著進度與選取更新（傳複本，避免把響應式物件交給 Three.js）
watchEffect(() => {
    const ghost = ghostPart.value
    scene.update({
        stage: activeStage.value,
        progress: cloneKitProgress(progress.value),
        view: view.value,
        focusPart: focusPart.value,
        selectedPart: activeStage.value === 'build' ? ghost : selectedPart.value,
        selectedZone: selectedZone.value,
        selectedDecal: selectedDecal.value,
        placingDecal: !!pendingDecal.value,
        showGhost: !!ghost && !blockers.value[ghost],
        autoRotate: false,
    })
})

// 手機抽屜：把手往上拉一段、往下拉一段（展開 → 一般 → 只剩把手），點一下往上一段、展開時點一下收小；組裝時的零件清單打開就是展開的，往下拉或點一下就關掉
const sheetExpanded = computed(() => inCanvasTools.value ? toolSheetOpen.value : sheetState.value !== 'closed')
function openToolSheet() {
    toolSheetOpen.value = true
    if (activeStage.value === 'build') partListOpen.value = true
}
function moveSheet(direction: 'up' | 'down') {
    if (inCanvasTools.value) {
        toolSheetOpen.value = direction === 'up'
        return
    }
    const order: SheetState[] = ['closed', 'peek', 'open']
    const index = order.indexOf(sheetState.value) + (direction === 'up' ? 1 : -1)
    sheetState.value = order[Math.min(Math.max(index, 0), order.length - 1)]!
}
function toggleSheet() {
    if (inCanvasTools.value) toolSheetOpen.value = false
    else moveSheet(sheetState.value === 'open' ? 'down' : 'up')
}
// 從完整面板選了水貼紙就收起面板，讓整個模型露出來好點選要貼的位置
watch(pendingDecal, (decalId) => {
    if (decalId) toolSheetOpen.value = false
})
let sheetStartY: number | null = null
function sheetPointerDown(event: PointerEvent) {
    sheetStartY = event.clientY
}
function sheetPointerUp(event: PointerEvent) {
    if (sheetStartY === null) return
    const delta = event.clientY - sheetStartY
    sheetStartY = null
    if (delta < -20) moveSheet('up')
    else if (delta > 20) moveSheet('down')
    else toggleSheet()
}

// 上色、水貼、擺姿勢、完成的引導文字：跟組裝一樣說清楚現在要做什麼
const STAGE_HINT_ICONS: Record<KitStage, string> = { build: 'i-heroicons-scissors', paint: 'i-heroicons-paint-brush', decal: 'i-heroicons-sparkles', pose: 'i-heroicons-hand-raised', done: 'i-heroicons-camera' }
const hasAssembledJoints = computed(() => getKitJointParts(props.kit).some(part => progress.value.assembled.includes(part.id)))
const hint = computed(() => {
    const assembled = progress.value.assembled.length > 0
    switch (activeStage.value) {
        case 'paint':
            if (!assembled) return '先組裝好零件才能上色'
            if (!selectedPart.value) return '點模型上的零件來上色，會直接選到點到的那一區'
            return isStageDone('paint') ? '繼續點其他零件上色，滿意了就往下一步' : '選一個顏色塗上去'
        case 'decal':
            if (!assembled) return '先組裝好零件才能貼水貼'
            if (pendingDecal.value) return '點模型表面，把水貼貼上去'
            if (selectedDecal.value) return '按住水貼拖動換位置，用旁邊的把手旋轉、縮放'
            return progress.value.decals.length ? '再選一張水貼，或點已貼上的水貼調整' : '從水貼紙選一張貼到模型上'
        case 'pose':
            if (!hasAssembledJoints.value) return '裝上頭、手臂這些可動的零件後就能擺姿勢'
            return '按住可動的零件左右或上下拖曳擺姿勢'
        case 'done': return complete.value ? '拍照模式：轉動模型找個好角度，按下面的快門' : '還有零件沒裝上，先去組裝'
        default: return ''
    }
})
// 引導列右邊的按鈕：還沒組裝就回去組裝；這一階段做過事就往下一階段
const stageAction = computed(() => {
    const stage = activeStage.value
    if (stage === 'build') return null
    //還沒組完就到完成：手機面板收起來看不到完成面板，引導列直接帶回組裝
    if (stage === 'done') return complete.value ? null : { label: '去組裝', run: () => setStage('build') }
    if (!progress.value.assembled.length || (stage === 'pose' && !hasAssembledJoints.value)) return { label: '去組裝', run: () => setStage('build') }
    const nextStage = getKitNextStage(props.kit, stage)
    return nextStage && isStageDone(stage) ? { label: nextStage.label, run: () => setStage(nextStage.stage) } : null
})
const sceneLabel = computed(() => `${props.kit.title} 3D 畫面：${KIT_STAGE_LABELS[activeStage.value]}，可拖曳旋轉、雙指或滾輪縮放`)
const saveText = computed(() => ({ idle: '', saving: '儲存中…', saved: '已自動儲存', error: '儲存失敗，稍後自動重試', stopped: props.stoppedText })[props.saveStatus])
</script>
