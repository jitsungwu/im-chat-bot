import React from 'react';
import { Phone, Mail, MapPin, Clock, ExternalLink } from 'lucide-react';
import { FJU_IM_CONTACT } from '../data/defaultKnowledgeBase';

export default function DepartmentContactCard() {
  return (
    <div className="mt-4 rounded-xl border border-border-color bg-bg-canvas p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border-color">
        <div>
          <h4 className="text-sm font-semibold text-primary-blue">
            {FJU_IM_CONTACT.name}
          </h4>
          <p className="text-xs text-text-muted mt-0.5">
            如需最新簡章細節或個別諮詢，歡迎直接與系辦聯繫
          </p>
        </div>
        <a
          href={FJU_IM_CONTACT.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary-blue hover:text-accent-gold transition-colors whitespace-nowrap shrink-0"
        >
          前往官方網站
          <ExternalLink size={13} />
        </a>
      </div>

      <dl className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-xs text-text-dark">
        <div className="flex items-start gap-2">
          <Phone size={14} className="text-primary-blue mt-0.5 shrink-0" />
          <div>
            <dt className="text-text-muted">大學部秘書電話</dt>
            <dd className="font-mono tabular-nums font-medium mt-0.5">
              <a href="tel:0229052666" className="hover:underline">
                {FJU_IM_CONTACT.undergradPhone}
              </a>
            </dd>
          </div>
        </div>

        <div className="flex items-start gap-2">
          <Phone size={14} className="text-primary-blue mt-0.5 shrink-0" />
          <div>
            <dt className="text-text-muted">碩士班秘書電話</dt>
            <dd className="font-mono tabular-nums font-medium mt-0.5">
              <a href="tel:0229052940" className="hover:underline">
                {FJU_IM_CONTACT.gradPhone}
              </a>
            </dd>
          </div>
        </div>

        <div className="flex items-start gap-2">
          <Mail size={14} className="text-primary-blue mt-0.5 shrink-0" />
          <div className="min-w-0">
            <dt className="text-text-muted">官方電子信箱</dt>
            <dd className="font-mono font-medium mt-0.5 truncate">
              <a href={`mailto:${FJU_IM_CONTACT.email}`} className="hover:underline">
                {FJU_IM_CONTACT.email}
              </a>
            </dd>
          </div>
        </div>

        <div className="flex items-start gap-2">
          <Clock size={14} className="text-primary-blue mt-0.5 shrink-0" />
          <div>
            <dt className="text-text-muted">辦公時間</dt>
            <dd className="mt-0.5 leading-relaxed">{FJU_IM_CONTACT.officeHours}</dd>
          </div>
        </div>

        <div className="flex items-start gap-2 sm:col-span-2 pt-1">
          <MapPin size={14} className="text-primary-blue mt-0.5 shrink-0" />
          <div>
            <dt className="text-text-muted">系辦位置</dt>
            <dd className="mt-0.5">{FJU_IM_CONTACT.address}</dd>
          </div>
        </div>
      </dl>
    </div>
  );
}
