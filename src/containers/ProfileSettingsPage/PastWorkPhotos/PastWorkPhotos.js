import React, { useEffect, useRef, useState } from 'react';

import { FormattedMessage, useIntl } from '../../../util/reactIntl';
import { pastWorkDelete, pastWorkSign, pastWorkStatus } from '../../../util/api';
import {
  PAST_WORK_KEY,
  PAST_WORK_MAX,
  PAST_WORK_MAX_BYTES,
  cloudinaryVariant,
  getPastWorkPhotos,
} from '../../../util/pastWork';

import css from './PastWorkPhotos.module.css';

const ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif';

// Upload one file straight to Cloudinary with a signature from our server.
const uploadToCloudinary = async file => {
  const { cloudName, apiKey, timestamp, folder, signature } = await pastWorkSign();
  const form = new FormData();
  form.append('file', file);
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', folder);
  form.append('signature', signature);
  const res = await window.fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: form,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || 'Upload failed');
  }
  return {
    publicId: data.public_id,
    url: data.secure_url,
    width: data.width,
    height: data.height,
  };
};

/**
 * Past-work photo manager on the profile settings page (providers only).
 * Each upload or removal is saved to the profile right away.
 *
 * @component
 * @param {Object} props
 * @param {Object} props.publicData current user's publicData
 * @param {Function} props.onSave saves { publicData } to the profile; returns a promise
 * @returns {JSX.Element|null}
 */
const PastWorkPhotos = props => {
  const intl = useIntl();
  const { publicData, onSave } = props;
  const [enabled, setEnabled] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const inputRef = useRef(null);

  // Client-only check: is Cloudinary set up on the server?
  useEffect(() => {
    let active = true;
    pastWorkStatus()
      .then(r => active && setEnabled(!!r?.enabled))
      .catch(() => active && setEnabled(false));
    return () => {
      active = false;
    };
  }, []);

  const photos = getPastWorkPhotos(publicData);
  const slotsLeft = PAST_WORK_MAX - photos.length;

  const save = list => onSave({ publicData: { [PAST_WORK_KEY]: list } });

  const handleFiles = async e => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    setError(null);

    const tooBig = files.filter(f => f.size > PAST_WORK_MAX_BYTES);
    const usable = files.filter(f => f.size <= PAST_WORK_MAX_BYTES).slice(0, slotsLeft);
    if (tooBig.length) {
      setError(intl.formatMessage({ id: 'PastWorkPhotos.tooBig' }));
    } else if (files.length > slotsLeft) {
      setError(intl.formatMessage({ id: 'PastWorkPhotos.tooMany' }, { max: PAST_WORK_MAX }));
    }
    if (!usable.length) return;

    setBusy(true);
    let list = photos;
    try {
      for (const file of usable) {
        const photo = await uploadToCloudinary(file);
        list = [...list, photo];
        await save(list);
      }
    } catch (err) {
      setError(intl.formatMessage({ id: 'PastWorkPhotos.uploadFailed' }));
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async photo => {
    setError(null);
    setBusy(true);
    try {
      await save(photos.filter(p => p.publicId !== photo.publicId));
      // Remove the file too; if that fails the photo is already off the profile.
      pastWorkDelete(photo.publicId).catch(() => null);
    } catch (err) {
      setError(intl.formatMessage({ id: 'PastWorkPhotos.removeFailed' }));
    } finally {
      setBusy(false);
    }
  };

  if (enabled === null) {
    return null;
  }

  return (
    <section className={css.root}>
      <h2 className={css.title}>
        <FormattedMessage id="PastWorkPhotos.title" />
      </h2>
      <p className={css.help}>
        <FormattedMessage id="PastWorkPhotos.help" values={{ max: PAST_WORK_MAX }} />
      </p>

      {!enabled ? (
        <p className={css.notice}>
          <FormattedMessage id="PastWorkPhotos.notSetUp" />
        </p>
      ) : (
        <>
          {photos.length > 0 ? (
            <ul className={css.grid}>
              {photos.map(p => (
                <li key={p.publicId} className={css.item}>
                  <img
                    className={css.thumb}
                    src={cloudinaryVariant(p.url, 'c_fill,w_300,h_300')}
                    alt={intl.formatMessage({ id: 'PastWorkPhotos.alt' })}
                  />
                  <button
                    type="button"
                    className={css.remove}
                    onClick={() => handleRemove(p)}
                    disabled={busy}
                    aria-label={intl.formatMessage({ id: 'PastWorkPhotos.remove' })}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          {slotsLeft > 0 ? (
            <>
              <input
                ref={inputRef}
                id="pastWorkPhotosInput"
                className={css.input}
                type="file"
                accept={ACCEPT}
                multiple
                onChange={handleFiles}
                disabled={busy}
              />
              <label htmlFor="pastWorkPhotosInput" className={css.addButton} aria-disabled={busy}>
                {busy ? (
                  <FormattedMessage id="PastWorkPhotos.uploading" />
                ) : (
                  <FormattedMessage id="PastWorkPhotos.add" />
                )}
              </label>
            </>
          ) : (
            <p className={css.help}>
              <FormattedMessage id="PastWorkPhotos.full" values={{ max: PAST_WORK_MAX }} />
            </p>
          )}
          {error ? <p className={css.error}>{error}</p> : null}
        </>
      )}
    </section>
  );
};

export default PastWorkPhotos;
