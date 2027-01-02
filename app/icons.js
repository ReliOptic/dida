import {
  createElement, WandSparkles, ExternalLink, Plus, HardDrive, Clock, Play,
  RefreshCw, Newspaper, Link2, Settings, Leaf, Sprout, X, Power, ChevronLeft,
  ChevronRight, Folder, FolderPlus, FileText, Download, SlidersHorizontal,
  RotateCcw, MousePointer2, ArrowUpRight, MessageCircle, ArrowUp, ChevronDown,
  Check, LogIn, Square, Ellipsis, Image
} from 'lucide'
import acorn from './icons/acorn.svg'
import finder from './icons/brand-finder.svg'
import drive from './icons/drive.svg'

const symbols={
  wand:WandSparkles,open:ExternalLink,plus:Plus,disk:HardDrive,clock:Clock,play:Play,
  sync:RefreshCw,brief:Newspaper,link:Link2,settings:Settings,leaf:Leaf,stash:Sprout,
  close:X,quit:Power,back:ChevronLeft,next:ChevronRight,folder:Folder,new:FolderPlus,
  file:FileText,down:Download,appearance:SlidersHorizontal,reset:RotateCcw,
  prompt:MessageCircle,send:ArrowUp,collapse:ChevronDown,pointer:MousePointer2,original:ArrowUpRight,
  check:Check,login:LogIn,stop:Square,more:Ellipsis,photo:Image
}
// Bundled, trusted artwork only. Keep original paths, including brand colors.
const artwork={acorn,finder,drive}
export function icon(key){
  let svg
  if(Object.hasOwn(artwork,key)){
    const template=document.createElement('template')
    template.innerHTML=artwork[key]
    svg=template.content.querySelector('svg')
  }else svg=createElement(symbols[key])
  svg.setAttribute('aria-hidden','true')
  svg.classList.add('icon','icon-'+key)
  if(key!=='drive')svg.setAttribute('stroke-width','1.75')
  return svg
}
