import {
  createElement, WandSparkles, ExternalLink, Plus, HardDrive, Clock, Play,
  RefreshCw, Newspaper, Link2, Settings, Leaf, Sprout, X, Power, ChevronLeft,
  ChevronRight, Folder, FolderPlus, FileText, Download, SlidersHorizontal,
  RotateCcw, MousePointer2, ArrowUpRight, MessageCircle, ArrowUp, ChevronDown,
  Check, LogIn, Square, Ellipsis, Image, Bell, CircleAlert, PenLine, Eye, Volume2, Copy, Globe, FolderOpen, Monitor, Video, Music, TableProperties
} from 'lucide'
import acorn from './icons/acorn.svg'
import finder from './icons/brand-finder.svg'
import drive from './icons/drive.svg'
import claude from './icons/claude.svg'
import codex from './icons/codex.svg'
import gemini from './icons/gemini.svg'
import grok from './icons/grok.svg'
import notion from './icons/notion.svg'
import slack from './icons/slack.svg'
import obsidian from './icons/obsidian.svg'

const symbols={
  wand:WandSparkles,open:ExternalLink,plus:Plus,disk:HardDrive,clock:Clock,play:Play,
  sync:RefreshCw,brief:Newspaper,link:Link2,settings:Settings,leaf:Leaf,stash:Sprout,
  close:X,quit:Power,back:ChevronLeft,next:ChevronRight,folder:Folder,new:FolderPlus,
  file:FileText,down:Download,appearance:SlidersHorizontal,reset:RotateCcw,
  prompt:MessageCircle,send:ArrowUp,collapse:ChevronDown,pointer:MousePointer2,original:ArrowUpRight,
  check:Check,login:LogIn,stop:Square,more:Ellipsis,photo:Image,
  bell:Bell,alert:CircleAlert,pen:PenLine,eye:Eye,sound:Volume2,copy:Copy,web:Globe,opened:FolderOpen,desktop:Monitor,video:Video,audio:Music,table:TableProperties
}
// Bundled, trusted artwork only. Keep original paths, including brand colors.
const marks={drive,claude,codex,gemini,grok,notion,slack,obsidian}
const artwork={acorn,finder,...marks}
let drawn=0
export function icon(key){
  let svg
  if(Object.hasOwn(artwork,key)){
    const template=document.createElement('template')
    template.innerHTML=artwork[key]
    svg=template.content.querySelector('svg')
    // Gradients are found by id, so every copy gets its own.
    for(const el of svg.querySelectorAll('[id]')){
      const id=el.id,next='mark'+ ++drawn
      el.id=next
      for(const x of svg.querySelectorAll('[fill^="url"]'))if(x.getAttribute('fill')==='url(#'+id+')')x.setAttribute('fill','url(#'+next+')')
    }
  }else svg=createElement(symbols[key])
  svg.setAttribute('aria-hidden','true')
  svg.classList.add('icon','icon-'+key)
  if(!Object.hasOwn(marks,key))svg.setAttribute('stroke-width','1.75')
  return svg
}
