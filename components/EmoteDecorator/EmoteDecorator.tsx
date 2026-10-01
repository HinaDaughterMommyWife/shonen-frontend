'use client';

import { getEmotesData, subscribeEmotesData } from '@/common';
import { EmoteData } from '@/common/emotes';
import { resolveEmoteToken } from '@/common/emoteResolver';
import { effectAnimationMap, effectClassMap, wrapperClassMap } from '@/common/emotesEffects';
import { cn } from '@/lib/utils';
import React, { ReactElement, useSyncExternalStore } from 'react';
import EmoteSprite from './EmoteSprite';

interface EmoteDecoratorProps {
    children: React.ReactNode;
    emotesDataSSR?: Record<string, EmoteData>;
    displaySize?: number;
}

function EmoteDecorator({ children, emotesDataSSR, displaySize = 64 }: EmoteDecoratorProps) {
    const liveEmotesData = useSyncExternalStore(subscribeEmotesData, getEmotesData, getEmotesData);
    const emotesData: Record<string, EmoteData> = emotesDataSSR ?? liveEmotesData;

    function transform(node: React.ReactNode): React.ReactNode {
        if (typeof node === 'string') {
            const parts = node.split(/(\s+)/g).filter(Boolean).flatMap(part => {
                const match = part.match(/^(.+?)([.,;:!?¿¡])$/);
                if (match) {
                    return [match[1], match[2]];
                }
                return [part];
            });

            const result: React.ReactNode[] = [];
            let textBuffer = '';

            parts.forEach((part, index) => {
                const resolved = resolveEmoteToken(part, emotesData);

                if (resolved) {
                    const { baseName, emoteData, emote, effectKeys } = resolved;
                    const isAnimated = 'animationDuration' in emote;

                    const effectClasses = effectKeys.map(key => effectClassMap[key]).filter(Boolean).join(' ');
                    const animationFromEffect = effectKeys.map(key => effectAnimationMap[key]).filter(Boolean).join(', ');
                    const wrapperClasses = effectKeys.map(key => wrapperClassMap[key]).filter(Boolean).join(' ');

                    const filePath = isAnimated ? emoteData.filePaths.animated : emoteData.filePaths.static;

                    if (textBuffer) {
                        result.push(textBuffer);
                        textBuffer = '';
                    }

                    const emoteDiv = (
                        <EmoteSprite
                            key={`emote-${index}`}
                            name={baseName}
                            label={part}
                            emote={emote}
                            sheetURL={filePath.fileURL}
                            gridSize={filePath.gridSize}
                            displaySize={displaySize}
                            effectClasses={effectClasses}
                            animationFromEffect={animationFromEffect}
                        />
                    );

                    result.push(wrapperClasses
                        ? <span key={`wrap-${index}`} className={cn("inline-block", wrapperClasses)} style={{ width: `${displaySize}px`, height: `${displaySize}px` }}>{emoteDiv}</span>
                        : emoteDiv);

                } else {
                    textBuffer += part;
                }
            });

            if (textBuffer) {
                result.push(textBuffer);
            }

            return result;
        }

        if (Array.isArray(node)) {
            return node.map((child, i) => (
                <React.Fragment key={i}>{transform(child)}</React.Fragment>
            ));
        }

        if (React.isValidElement(node)) {
            const element = node as ReactElement<any>;
            const props = element.props as Record<string, any>;

            return React.cloneElement(element, {
                ...props,
                children: transform(props.children),
            });
        }

        return node;
    }



    return <>{transform(children)}</>;
}

export default React.memo(EmoteDecorator);
