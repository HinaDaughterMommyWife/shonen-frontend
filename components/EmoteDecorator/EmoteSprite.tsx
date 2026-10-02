'use client';

import { Emote } from '@/common/emotes';
import { ensureKeyframes, getEmoteSprite, keyframesName, subscribeEmoteSprite } from '@/lib/emoteSpriteCache';
import React, { useCallback, useInsertionEffect, useSyncExternalStore } from 'react';

interface EmoteSpriteProps {
    name: string;
    label: string;
    emote: Emote;
    sheetURL: string;
    gridSize: number;
    displaySize: number;
    effectClasses: string;
    animationFromEffect: string;
}

const getServerSprite = () => null;

function EmoteSprite({ name, label, emote, sheetURL, gridSize, displaySize, effectClasses, animationFromEffect }: EmoteSpriteProps) {
    const subscribe = useCallback(
        (listener: () => void) => subscribeEmoteSprite(sheetURL, name, { gridSize, emote }, listener),
        [sheetURL, name, gridSize, emote],
    );
    const getSprite = useCallback(() => getEmoteSprite(sheetURL, name), [sheetURL, name]);
    const sprite = useSyncExternalStore(subscribe, getSprite, getServerSprite);

    const isAnimated = 'animationDuration' in emote;
    const scale = sprite ? displaySize / sprite.frameWidth : 1;
    const keyframeName = sprite && isAnimated ? keyframesName(name, displaySize, sprite.sliced) : null;

    useInsertionEffect(() => {
        if (!sprite || !keyframeName) return;
        ensureKeyframes(keyframeName, sprite.frames.map(([x, y]) => [x * scale, y * scale]));
    }, [sprite, keyframeName, scale]);

    // Until the sprite is ready the box stays empty at its final size, so nothing shifts.
    const spriteStyle: React.CSSProperties = sprite
        ? {
            backgroundImage: `url(${sprite.url})`,
            backgroundSize: `${sprite.sheetWidth * scale}px ${sprite.sheetHeight * scale}px`,
            backgroundPosition: `-${sprite.frames[0][0] * scale}px -${sprite.frames[0][1] * scale}px`,
        }
        : {};

    const animation = [
        keyframeName && 'animationDuration' in emote ? `${keyframeName} ${emote.animationDuration}ms steps(1) infinite` : '',
        animationFromEffect,
    ].filter(Boolean).join(', ');

    return (
        <div
            title={label}
            aria-label={label}
            data-destructible="emote"
            className={`inline-block align-text-bottom bg-no-repeat bg-center ${effectClasses}`}
            style={{
                width: `${displaySize}px`,
                height: `${displaySize}px`,
                contentVisibility: 'auto',
                containIntrinsicSize: `${displaySize}px ${displaySize}px`,
                ...spriteStyle,
                animation: animation || undefined,
            }}
        >
            <img
                src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAAXNSR0IArs4c6QAAAAtJREFUGFdjYAACAAAFAAGq1chRAAAAAElFTkSuQmCC"
                width={displaySize}
                height={displaySize}
                alt={label}
                aria-label={label}
                title={label}
            />
        </div>
    );
}

export default React.memo(EmoteSprite);
