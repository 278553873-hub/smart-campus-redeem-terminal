import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import ClassRecordLogView from '../../mobile-app/views/ClassRecordLogView';
import TeacherRecordInputBar from '../../mobile-app/components/TeacherRecordInputBar';
import MobilePhotoCapture from '../../mobile-app/components/ui/MobilePhotoCapture';
import { useHoldToTalk } from '../../mobile-app/hooks/useHoldToTalk';
import { useTeacherRecordPhotos } from '../../mobile-app/hooks/useTeacherRecordPhotos';
import { recordHomePageVariables, teacherBrandCssVariables } from '../../mobile-app/styles/teacherMobileTokens';
import { MOCK_CLASSES } from '../../mobile-app/constants';
import type { TeacherSpaceOption } from '../../mobile-app/domain/teacherSpaceAccess';

export default function PadRecordWorkspace({
    currentSpace, onIndicators, onInputOpenChange, onModalChange,
}: { currentSpace: TeacherSpaceOption; onIndicators: () => void; onInputOpenChange?: (open: boolean) => void; onModalChange?: (open: boolean) => void }) {
    const photoDraft = useTeacherRecordPhotos(currentSpace.id);
    useEffect(() => { onInputOpenChange?.(photoDraft.cameraOpen); }, [photoDraft.cameraOpen, onInputOpenChange]);
    const [showKeyboard, setShowKeyboard] = useState(false);
    const [inputText, setInputText] = useState('');
    const [guidePending, setGuidePending] = useState(true);
    const [pending, setPending] = useState<any>(null);

    const complete = (result: { type: string; text: string; photos?: File[] }) => {
        setGuidePending(false);
        setPending({ ...result, requestId: crypto.randomUUID() });
        setShowKeyboard(false);
        setInputText('');
        photoDraft.clearPhotos();
        photoDraft.setCameraOpen(false);
    };
    // 沿用手机端的按住、上滑取消与音量反馈；演示会话不接入正式识别服务。
    const voice = useHoldToTalk(() => {}, () => {}, {
        createSession: callbacks => {
            let closed = false;
            return {
                start() { setGuidePending(false); },
                release() {
                    if (closed) return;
                    closed = true;
                    callbacks.finish();
                    complete({
                        type: 'voice',
                        text: '三年级二班早操队伍整齐，做操规范。',
                        photos: photoDraft.photos.map(photo => photo.file),
                    });
                },
                cancel() { closed = true; callbacks.finish(); },
            };
        },
    });
    const overlayRoot = typeof document !== 'undefined' ? (document.getElementById('teacher-mobile-overlay-root') ?? document.body) : null;

    return <div className="pad-record-workspace" data-record-photo-panel={photoDraft.photos.length > 0}>
        <div hidden={photoDraft.cameraOpen} className="pad-record-base">
        <div className="pad-record-adapted">
            <ClassRecordLogView activeTab="class" onTabChange={() => {}} canRecordClass availableRecordScopes={['class']}
                onToggleModal={onModalChange} showFirstRecordGuide={guidePending}
                showFirstRecordGuideArrow={!inputText.trim() && photoDraft.photos.length === 0}
                isMainView onBack={() => {}} onViewIndicators={onIndicators} classes={MOCK_CLASSES}
                currentSpace={currentSpace} newRecordData={pending} onClearNewRecord={() => setPending(null)} />
        </div>
        <div className="pad-shared-input">
            <TeacherRecordInputBar showKeyboard={showKeyboard} showTabBar={false}
                inputText={inputText} hasSelectionTarget emptySelectionPrompt="请选择班级"
                isMultiSelectMode={false} selectedTargetCount={0} selectedTargetUnit="个班级"
                voicePressState={voice.state} voice={voice}
                attachments={photoDraft.photos} onRemoveAttachment={photoDraft.removePhoto}
                onInputChange={setInputText}
                onSubmit={() => {
                    if (!inputText.trim() && !photoDraft.photos.length) return;
                    complete({
                        type: inputText.trim() ? 'text' : 'camera',
                        text: inputText,
                        photos: photoDraft.photos.map(photo => photo.file),
                    });
                }}
                onCloseKeyboard={() => setShowKeyboard(false)}
                onCameraClick={() => { voice.cancel(); photoDraft.setCameraOpen(true); }}
                onKeyboardClick={() => setShowKeyboard(true)}
                themeStyle={{ ...teacherBrandCssVariables, ...recordHomePageVariables } as React.CSSProperties} />
        </div>
        </div>
        {photoDraft.cameraOpen && overlayRoot && createPortal(
            <MobilePhotoCapture
                remaining={photoDraft.remaining}
                thumbnail={photoDraft.photos.at(-1)?.url}
                onClose={() => photoDraft.setCameraOpen(false)}
                onSelect={photoDraft.addPhotos}
            />,
            overlayRoot,
        )}
    </div>;
}
