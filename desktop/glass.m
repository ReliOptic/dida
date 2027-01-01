// One AppKit surface under Chromium, bounded to the open popover in points.
// The rest of this borderless window (especially the squirrel) stays clear.
#import <AppKit/AppKit.h>
#import <QuartzCore/QuartzCore.h>
#import <objc/runtime.h>
#include <node_api.h>
#include <string.h>
#include <math.h>

static char surfaceKey;

static const char *updateSurface(NSView *host, double *p) {
  NSView *surface = objc_getAssociatedObject(host, &surfaceKey);
  // The renderer sends a zero frame on close and when the accessibility
  // media query disables transparency. AppKit also honors system settings.
  if (p[2] <= 0 || p[3] <= 0) {
    [surface removeFromSuperview];
    objc_setAssociatedObject(host, &surfaceKey, nil, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
    return "off";
  }
  NSRect bounds = host.bounds;
  CGFloat y = host.isFlipped ? p[1] : NSHeight(bounds) - p[1] - p[3];
  NSRect frame = NSIntersectionRect(bounds, NSMakeRect(p[0], y, p[2], p[3]));
  CGFloat radius = MIN(p[4], MIN(NSWidth(frame), NSHeight(frame)) / 2);
  const char *material = "vibrancy";

  [CATransaction begin];
  [CATransaction setDisableActions:YES];
#if __MAC_OS_X_VERSION_MAX_ALLOWED >= 260000
  if (@available(macOS 26.0, *)) {
    NSGlassEffectView *glass = (NSGlassEffectView *)surface;
    if (!glass) glass = [[NSGlassEffectView alloc] initWithFrame:frame];
    glass.cornerRadius = radius;
    surface = glass;
    material = "glass";
  }
#endif
  if (!surface) {
    NSVisualEffectView *blur = [[NSVisualEffectView alloc] initWithFrame:frame];
    blur.blendingMode = NSVisualEffectBlendingModeBehindWindow;
    blur.material = NSVisualEffectMaterialPopover;
    blur.state = NSVisualEffectStateActive;
    blur.wantsLayer = YES;
    blur.layer.masksToBounds = YES;
    surface = blur;
  }
  if ([surface isKindOfClass:NSVisualEffectView.class]) surface.layer.cornerRadius = radius;
  surface.frame = frame;
  surface.alphaValue = p[5];
  if (!surface.superview) {
    [host addSubview:surface positioned:NSWindowBelow relativeTo:nil];
    objc_setAssociatedObject(host, &surfaceKey, surface, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
  }
  [CATransaction commit];
  const BOOL attached = surface.window && surface.superview == host && !NSIsEmptyRect(frame);
  const BOOL aligned = NSEqualRects(surface.frame, frame) && fabs(surface.alphaValue - p[5]) < 0.001;
  return attached && aligned ? material : "off";
}

static napi_value update(napi_env env, napi_callback_info info) {
  size_t argc = 7, length = 0;
  napi_value args[7], result;
  void *buffer = NULL, *handle = NULL;
  double p[6];
  if (![NSThread isMainThread] ||
      napi_get_cb_info(env, info, &argc, args, NULL, NULL) != napi_ok || argc != 7 ||
      napi_get_buffer_info(env, args[0], &buffer, &length) != napi_ok || length != sizeof(handle)) {
    napi_throw_type_error(env, NULL, "Expected an Electron window on the main thread");
    return NULL;
  }
  memcpy(&handle, buffer, sizeof(handle));
  for (int i = 0; i < 6; i++) {
    if (napi_get_value_double(env, args[i+1], &p[i]) != napi_ok || !isfinite(p[i])) {
      napi_throw_type_error(env, NULL, "Invalid panel geometry");
      return NULL;
    }
  }
  if (p[5] < 0.25 || p[5] > 1) {
    napi_throw_range_error(env, NULL, "Invalid panel opacity");
    return NULL;
  }
  @autoreleasepool {
    NSView *host = (__bridge NSView *)handle;
    const char *mode = host.window ? updateSurface(host, p) : "off";
    napi_create_string_utf8(env, mode, NAPI_AUTO_LENGTH, &result);
  }
  return result;
}

static napi_value init(napi_env env, napi_value exports) {
  napi_value function;
  napi_create_function(env, "update", NAPI_AUTO_LENGTH, update, NULL, &function);
  napi_set_named_property(env, exports, "update", function);
  return exports;
}
NAPI_MODULE(dida_glass, init)
