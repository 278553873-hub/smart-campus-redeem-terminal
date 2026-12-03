import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';
import { mobileSheetActionClass } from '../ui/mobileSheetActionStyles';
import { classDetailYellowSheetVariables } from '../../styles/teacherMobileYellowTheme';
import {
  clonePortraitContent,
  COMPANION_FRAME_PREFIX,
  FIVE_EDUCATION_FIELDS,
  formatLightChoice,
  formatLightChoiceList,
  formatTeacherVoicesToText,
  OBSERVATION_DIMENSIONS,
  parseLightChoiceListText,
  parseLightChoiceText,
  parseTeacherVoicesFromText,
  PORTRAIT_LENGTH_GUIDE,
  stripCompanionFrame,
  TEMPERAMENT_JUDGMENT_OPTIONS,
  THREE_CAPABILITY_FIELDS,
  validateLightDirection,
  validateMessage,
  validateObservationItem,
  validateVoices,
  validateWatchItem,
  type InitialPortraitContent,
} from '../../domain/studentInitialPortrait';
import {
  PortraitTextareaField,
  PortraitTextInputField,
} from './InitialPortraitFormFields';
import './initialPortrait.css';

export type InitialPortraitEditTarget =
  | { kind: 'observation'; index: number }
  | { kind: 'voiceSource'; source: 'parent' | 'child' | 'teacher' }
  | { kind: 'fiveEducations' }
  | { kind: 'threeCapabilities' }
  | { kind: 'lightChoices' }
  | { kind: 'lightSynthesis' }
  | { kind: 'watchItem'; index: number }
  | { kind: 'watchCreate' }
  | { kind: 'message' };

interface InitialPortraitEditorSheetProps {
  target: InitialPortraitEditTarget | null;
  currentContent: InitialPortraitContent;
  onSave: (nextContent: InitialPortraitContent, toastMessage?: string) => void;
  onClose: () => void;
}

const VOICE_SOURCE_TITLES = {
  parent: '家长说……',
  child: '孩子说……',
  teacher: '老师看到了……',
} as const;

function getEditorTitle(target: InitialPortraitEditTarget | null): string {
  if (!target) return '';
  switch (target.kind) {
    case 'observation':
      return OBSERVATION_DIMENSIONS[target.index]?.label ?? '基础信息汇总';
    case 'voiceSource':
      return VOICE_SOURCE_TITLES[target.source];
    case 'fiveEducations':
      return '五育初印象';
    case 'threeCapabilities':
      return '三力小萌芽';
    case 'lightChoices':
      return '光芒图初始方向';
    case 'lightSynthesis':
      return '交汇建议';
    case 'watchItem':
      return `待观察 0${target.index + 1}`;
    case 'watchCreate':
      return '新增待观察卡片';
    case 'message':
      return '成像寄语';
  }
}

const InitialPortraitEditorSheet: React.FC<InitialPortraitEditorSheetProps> = ({
  target,
  currentContent,
  onSave,
  onClose,
}) => {
  const formId = useId();
  const radioGroupId = useId();
  const errorBannerRef = useRef<HTMLParagraphElement | null>(null);
  const [draft, setDraft] = useState<InitialPortraitContent>(() => clonePortraitContent(currentContent));
  const [voiceText, setVoiceText] = useState('');
  const [lightFieldsDraft, setLightFieldsDraft] = useState({
    childWant: '',
    childStrong: '',
    parentPriority: '',
    teacherTendency: '',
  });
  const [watchDraft, setWatchDraft] = useState({ title: '', text: '' });
  const [error, setError] = useState('');

  const targetKey = target ? JSON.stringify(target) : 'closed';

  useEffect(() => {
    if (!target) return;
    setDraft(clonePortraitContent(currentContent));
    setError('');

    if (target.kind === 'voiceSource') {
      if (target.source === 'parent') setVoiceText(currentContent.voices.parent.join('\n'));
      else if (target.source === 'child') setVoiceText(currentContent.voices.child.join('\n'));
      else setVoiceText(formatTeacherVoicesToText(currentContent.voices.teacher));
    } else if (target.kind === 'lightChoices') {
      setLightFieldsDraft({
        childWant: formatLightChoice(currentContent.lightDirection.childWant),
        childStrong: formatLightChoice(currentContent.lightDirection.childStrong),
        parentPriority: formatLightChoiceList(currentContent.lightDirection.parentPriority),
        teacherTendency: formatLightChoice(currentContent.lightDirection.teacherTendency),
      });
    } else if (target.kind === 'watchItem') {
      const current = currentContent.watchList[target.index];
      setWatchDraft({ title: current?.title ?? '', text: current?.text ?? '' });
    } else if (target.kind === 'watchCreate') {
      setWatchDraft({ title: '', text: '' });
    }
  }, [targetKey, currentContent]);

  const handleDeleteWatchCard = () => {
    if (target?.kind !== 'watchItem') return;
    const next = clonePortraitContent(currentContent);
    next.watchList = next.watchList.filter((_, idx) => idx !== target.index);
    onSave(next, '已删除卡片');
    onClose();
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!target) return;

    const normalized = clonePortraitContent(draft);
    let validationError: string | null = null;

    switch (target.kind) {
      case 'observation': {
        const obs = normalized.observations[target.index];
        obs.parent = obs.parent.trim();
        obs.child = obs.child.trim();
        obs.teacher = obs.teacher.trim();
        if (obs.dimensionKey !== 'temperament') {
          obs.judgmentBody = obs.judgmentBody.trim();
        }
        validationError = validateObservationItem(obs);
        break;
      }
      case 'voiceSource': {
        if (target.source === 'parent') {
          normalized.voices.parent = voiceText.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
        } else if (target.source === 'child') {
          normalized.voices.child = voiceText.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
        } else {
          normalized.voices.teacher = parseTeacherVoicesFromText(voiceText);
        }
        validationError = validateVoices(normalized.voices);
        break;
      }
      case 'fiveEducations': {
        for (const field of FIVE_EDUCATION_FIELDS) {
          const text = normalized.fiveEducations[field.key].trim();
          normalized.fiveEducations[field.key] = text;
          if (text.length > PORTRAIT_LENGTH_GUIDE.fiveEducation.max) {
            validationError = `「${field.badge}」不能超过 ${PORTRAIT_LENGTH_GUIDE.fiveEducation.max} 个字符。`;
            break;
          }
        }
        break;
      }
      case 'threeCapabilities': {
        for (const field of THREE_CAPABILITY_FIELDS) {
          const text = normalized.threeCapabilities[field.key].trim();
          normalized.threeCapabilities[field.key] = text;
          if (text.length > PORTRAIT_LENGTH_GUIDE.threeCapability.max) {
            validationError = `「${field.label}」不能超过 ${PORTRAIT_LENGTH_GUIDE.threeCapability.max} 个字符。`;
            break;
          }
        }
        break;
      }
      case 'lightChoices': {
        normalized.lightDirection = {
          ...normalized.lightDirection,
          childWant: parseLightChoiceText(lightFieldsDraft.childWant),
          childStrong: parseLightChoiceText(lightFieldsDraft.childStrong),
          parentPriority: parseLightChoiceListText(lightFieldsDraft.parentPriority),
          teacherTendency: parseLightChoiceText(lightFieldsDraft.teacherTendency),
        };
        validationError = validateLightDirection(normalized.lightDirection);
        break;
      }
      case 'lightSynthesis': {
        normalized.lightDirection.synthesis = normalized.lightDirection.synthesis.trim();
        validationError = validateLightDirection(normalized.lightDirection);
        break;
      }
      case 'watchItem': {
        const nextItem = { title: watchDraft.title.trim(), text: watchDraft.text.trim() };
        validationError = validateWatchItem(nextItem);
        if (!validationError) {
          normalized.watchList[target.index] = nextItem;
        }
        break;
      }
      case 'watchCreate': {
        const nextItem = { title: watchDraft.title.trim(), text: watchDraft.text.trim() };
        validationError = validateWatchItem(nextItem);
        if (!validationError) {
          normalized.watchList = [...normalized.watchList, nextItem];
        }
        break;
      }
      case 'message': {
        normalized.message = {
          traits: [
            normalized.message.traits[0].trim(),
            normalized.message.traits[1].trim(),
            normalized.message.traits[2].trim(),
          ],
          mostNeedToBeUnderstood: normalized.message.mostNeedToBeUnderstood.trim(),
          companionStartPoint: stripCompanionFrame(normalized.message.companionStartPoint),
        };
        validationError = validateMessage(normalized.message);
        break;
      }
    }

    if (validationError) {
      setError(validationError);
      requestAnimationFrame(() => errorBannerRef.current?.focus({ preventScroll: false }));
      return;
    }

    try {
      onSave(normalized, target.kind === 'watchCreate' ? '已新增卡片' : '修改已保存');
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存失败，请重试。');
    }
  };

  const renderFormBody = () => {
    if (!target) return null;

    if (target.kind === 'observation') {
      const obs = draft.observations[target.index];
      const updateObs = (updater: (item: typeof obs) => typeof obs) => {
        setDraft(prev => {
          const next = clonePortraitContent(prev);
          next.observations[target.index] = updater(next.observations[target.index] as typeof obs) as never;
          return next;
        });
        setError('');
      };

      return (
        <div className="space-y-4">
          <PortraitTextareaField
            label="家长问卷"
            value={obs.parent}
            onChange={value => updateObs(item => ({ ...item, parent: value }))}
            placeholder="未记录可留空"
            hardMax={PORTRAIT_LENGTH_GUIDE.observationCell.max}
          />
          <PortraitTextareaField
            label="学生访谈"
            value={obs.child}
            onChange={value => updateObs(item => ({ ...item, child: value }))}
            placeholder="未记录可留空"
            hardMax={PORTRAIT_LENGTH_GUIDE.observationCell.max}
          />
          <PortraitTextareaField
            label="教师观察"
            value={obs.teacher}
            onChange={value => updateObs(item => ({ ...item, teacher: value }))}
            placeholder="未记录可留空"
            hardMax={PORTRAIT_LENGTH_GUIDE.observationCell.max}
          />
          {obs.dimensionKey === 'temperament' ? (
            <fieldset className="space-y-2.5">
              <legend className="text-sm font-semibold text-[var(--tm-text-primary)]">
                初步判断<span className="ml-0.5 text-[var(--tm-status-negative)]" aria-hidden="true">*</span>
              </legend>
              <div className="space-y-2">
                {TEMPERAMENT_JUDGMENT_OPTIONS.map(option => {
                  const selected = obs.temperamentJudgment === option.value;
                  const optionId = `${radioGroupId}-${option.value}`;
                  return (
                    <label
                      key={option.value}
                      htmlFor={optionId}
                      data-selected={selected ? 'true' : 'false'}
                      className="tm-portrait-radio-card"
                    >
                      <input
                        id={optionId}
                        type="radio"
                        name={radioGroupId}
                        value={option.value}
                        checked={selected}
                        onChange={() => updateObs(item => ({ ...item, temperamentJudgment: option.value }))}
                      />
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          selected
                            ? 'border-[var(--tm-brand-primary)] bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]'
                            : 'border-[var(--tm-gold-sheet-checkbox-border)] bg-[var(--tm-bg-surface)]'
                        }`}
                        aria-hidden="true"
                      >
                        {selected && <Check className="h-3 w-3" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-[var(--tm-text-primary)]">{option.value}</span>
                        <span className="mt-0.5 block text-xs leading-5 text-[var(--tm-text-secondary)]">{option.hint}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ) : (
            <PortraitTextareaField
              label="初步判断"
              value={obs.judgmentBody}
              onChange={value => updateObs(item => ({ ...item, judgmentBody: value }))}
              placeholder="填写初步判断"
              hardMax={PORTRAIT_LENGTH_GUIDE.observationJudgment.max}
              rows={3}
            />
          )}
        </div>
      );
    }

    if (target.kind === 'voiceSource') {
      const label = VOICE_SOURCE_TITLES[target.source];
      const placeholder = target.source === 'teacher'
        ? '上方一行写场景，下方一行写具体表现，多条之间空一行'
        : '每行一句原话';
      return (
        <PortraitTextareaField
          label={label}
          value={voiceText}
          onChange={value => { setVoiceText(value); setError(''); }}
          placeholder={placeholder}
          hardMax={PORTRAIT_LENGTH_GUIDE.voiceBlock.max}
          rows={6}
        />
      );
    }

    if (target.kind === 'fiveEducations') {
      return (
        <div className="space-y-4">
          {FIVE_EDUCATION_FIELDS.map(field => (
            <PortraitTextareaField
              key={field.key}
              label={field.fullLabel}
              value={draft.fiveEducations[field.key]}
              onChange={value => {
                setDraft(prev => ({
                  ...prev,
                  fiveEducations: { ...prev.fiveEducations, [field.key]: value },
                }));
                setError('');
              }}
              placeholder={field.placeholder}
              hardMax={PORTRAIT_LENGTH_GUIDE.fiveEducation.max}
              rows={3}
            />
          ))}
        </div>
      );
    }

    if (target.kind === 'threeCapabilities') {
      return (
        <div className="space-y-4">
          {THREE_CAPABILITY_FIELDS.map(field => (
            <PortraitTextareaField
              key={field.key}
              label={field.label}
              value={draft.threeCapabilities[field.key]}
              onChange={value => {
                setDraft(prev => ({
                  ...prev,
                  threeCapabilities: { ...prev.threeCapabilities, [field.key]: value },
                }));
                setError('');
              }}
              placeholder={field.placeholder}
              hardMax={PORTRAIT_LENGTH_GUIDE.threeCapability.max}
              rows={3}
            />
          ))}
        </div>
      );
    }

    if (target.kind === 'lightChoices') {
      return (
        <div className="space-y-4">
          <PortraitTextareaField
            label="孩子自己最想要的超能力"
            value={lightFieldsDraft.childWant}
            onChange={value => { setLightFieldsDraft(prev => ({ ...prev, childWant: value })); setError(''); }}
            hardMax={PORTRAIT_LENGTH_GUIDE.lightField.max}
            rows={2}
          />
          <PortraitTextareaField
            label="孩子觉得自己最厉害的超能力"
            value={lightFieldsDraft.childStrong}
            onChange={value => { setLightFieldsDraft(prev => ({ ...prev, childStrong: value })); setError(''); }}
            hardMax={PORTRAIT_LENGTH_GUIDE.lightField.max}
            rows={2}
          />
          <PortraitTextareaField
            label="家长最希望优先发展的方向"
            value={lightFieldsDraft.parentPriority}
            onChange={value => { setLightFieldsDraft(prev => ({ ...prev, parentPriority: value })); setError(''); }}
            hardMax={PORTRAIT_LENGTH_GUIDE.lightField.max}
            rows={3}
          />
          <PortraitTextareaField
            label="教师观察到的兴趣显性倾向"
            value={lightFieldsDraft.teacherTendency}
            onChange={value => { setLightFieldsDraft(prev => ({ ...prev, teacherTendency: value })); setError(''); }}
            hardMax={PORTRAIT_LENGTH_GUIDE.lightField.max}
            rows={2}
          />
        </div>
      );
    }

    if (target.kind === 'lightSynthesis') {
      return (
        <PortraitTextareaField
          label="交汇建议（核心光芒可能方向）"
          required
          value={draft.lightDirection.synthesis}
          onChange={synthesis => {
            setDraft(prev => ({ ...prev, lightDirection: { ...prev.lightDirection, synthesis } }));
            setError('');
          }}
          hardMax={PORTRAIT_LENGTH_GUIDE.lightSynthesis.max}
          rows={6}
        />
      );
    }

    if (target.kind === 'watchItem' || target.kind === 'watchCreate') {
      return (
        <div className="space-y-4">
          <PortraitTextInputField
            label="标题"
            required
            value={watchDraft.title}
            onChange={title => { setWatchDraft(prev => ({ ...prev, title })); setError(''); }}
            placeholder="填写观察要点标题"
            hardMax={PORTRAIT_LENGTH_GUIDE.watchTitle.max}
          />
          <PortraitTextareaField
            label="内容"
            required
            value={watchDraft.text}
            onChange={text => { setWatchDraft(prev => ({ ...prev, text })); setError(''); }}
            placeholder="填写具体观察说明"
            hardMax={PORTRAIT_LENGTH_GUIDE.watchText.max}
            rows={4}
          />
          {target.kind === 'watchItem' && (
            <button
              type="button"
              onClick={handleDeleteWatchCard}
              className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-status-negative-soft)] text-sm font-medium text-[var(--tm-status-negative-strong)]"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>删除这张卡片</span>
            </button>
          )}
        </div>
      );
    }

    if (target.kind === 'message') {
      const { message } = draft;
      const updateMessage = (patch: Partial<InitialPortraitContent['message']>) => {
        setDraft(prev => ({ ...prev, message: { ...prev.message, ...patch } }));
        setError('');
      };
      return (
        <div className="space-y-4">
          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-[var(--tm-text-primary)]">
              这个孩子最让我印象深刻的三个特质是：
            </legend>
            {(['①', '②', '③'] as const).map((badge, index) => (
              <PortraitTextInputField
                key={badge}
                label={`特质 ${badge}`}
                required
                value={message.traits[index]}
                onChange={value => {
                  const nextTraits: [string, string, string] = [...message.traits] as [string, string, string];
                  nextTraits[index] = value;
                  updateMessage({ traits: nextTraits });
                }}
                hardMax={PORTRAIT_LENGTH_GUIDE.messageTrait.max}
              />
            ))}
          </fieldset>

          <PortraitTextareaField
            label="他/她来到我们面前时，最需要被理解的是："
            required
            value={message.mostNeedToBeUnderstood}
            onChange={mostNeedToBeUnderstood => updateMessage({ mostNeedToBeUnderstood })}
            hardMax={PORTRAIT_LENGTH_GUIDE.messageNeed.max}
            rows={4}
          />

          <PortraitTextareaField
            label={`${COMPANION_FRAME_PREFIX}……开始留意`}
            required
            value={message.companionStartPoint}
            onChange={companionStartPoint => updateMessage({ companionStartPoint })}
            placeholder="填写陪伴切入点"
            hardMax={PORTRAIT_LENGTH_GUIDE.messageStartPoint.max}
            rows={2}
          />
        </div>
      );
    }

    return null;
  };

  const sheetTitle = getEditorTitle(target);
  const sunlitSheetTheme = classDetailYellowSheetVariables as React.CSSProperties;

  return (
    <MobileBottomSheet
      open={Boolean(target)}
      title={sheetTitle}
      onClose={onClose}
      showHandle={false}
      footerDivider={false}
      contentInset="none"
      sheetClassName="tm-gold-sheet tm-portrait-editor-sheet"
      themeVariables={sunlitSheetTheme}
      header={<MobileSunlitSheetHeader title={sheetTitle} onClose={onClose} />}
      footer={(
        <div className="grid grid-cols-2 gap-[var(--tm-layout-card-gap)]">
          <button
            type="button"
            onClick={onClose}
            className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-gold-sheet-secondary-btn-bg)] font-medium text-[var(--tm-text-primary)] active:bg-[var(--tm-gold-sheet-secondary-btn-pressed-bg)]`}
          >
            取消
          </button>
          <button
            type="submit"
            form={formId}
            className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-brand-primary)] font-semibold text-[var(--tm-brand-primary-foreground)] active:bg-[var(--tm-brand-primary-pressed)]`}
          >
            保存修改
          </button>
        </div>
      )}
    >
      <div className="tm-gold-sheet-body pb-6">
        <form id={formId} onSubmit={handleSubmit} noValidate className="space-y-4">
          {error && (
            <p
              ref={errorBannerRef}
              tabIndex={-1}
              role="alert"
              className="rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-status-negative-soft)] px-3 py-2.5 text-xs font-semibold leading-5 text-[var(--tm-status-negative-strong)] outline-none"
            >
              {error}
            </p>
          )}
          {renderFormBody()}
        </form>
      </div>
    </MobileBottomSheet>
  );
};

export default InitialPortraitEditorSheet;
